import express from 'express';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const app = express();
const PORT = 8080;

// 현재 폴더 경로 설정 (ES Modules 환경)
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PRODUCTS_FILE = path.join(__dirname, 'products.json');
const ORDERS_FILE = path.join(__dirname, 'orders.json');

// JSON 요청 본문을 읽을 수 있게 설정
app.use(express.json());

// 기존 index.html, style.css, app.js, images 등을 그대로 화면에 띄우기
app.use(express.static(__dirname));

// 1. 상품 목록 조회 API: GET /api/products
app.get('/api/products', async (req, res) => {
  try {
    const data = await fs.readFile(PRODUCTS_FILE, 'utf-8');
    const products = JSON.parse(data);
    res.json(products);
  } catch (error) {
    res.status(500).json({ message: '상품 목록을 불러오지 못했습니다.' });
  }
});

// 2. 주문 저장 및 서버 금액 계산 API: POST /api/orders
app.post('/api/orders', async (req, res) => {
  try {
    const { items } = req.body; // 예: [{ id: 1, quantity: 2 }]
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: '주문할 상품이 없습니다.' });
    }

    // 실제 상품 가격을 서버의 products.json에서 다시 조회
    const productData = await fs.readFile(PRODUCTS_FILE, 'utf-8');
    const products = JSON.parse(productData);

    let totalPrice = 0;
    const orderItems = items.map((item) => {
      const product = products.find((p) => String(p.id) === String(item.id));
      if (!product) {
        throw new Error(`존재하지 않는 상품입니다: ${item.id}`);
      }
      const quantity = Number(item.quantity) || 0;
      const subtotal = product.price * quantity;
      totalPrice += subtotal;

      return {
        id: product.id,
        name: product.name,
        price: product.price,
        quantity,
        subtotal,
      };
    });

    // 기존 주문 목록 불러오기 (없으면 빈 배열로 시작)
    let orders = [];
    try {
      const existingOrders = await fs.readFile(ORDERS_FILE, 'utf-8');
      orders = JSON.parse(existingOrders);
    } catch {
      orders = [];
    }

    const newOrder = {
      orderId: `ORD-${Date.now()}`,
      items: orderItems,
      totalPrice, // 서버에서 직접 계산한 안전한 합계
      createdAt: new Date().toISOString(),
    };

    orders.push(newOrder);
    await fs.writeFile(ORDERS_FILE, JSON.stringify(orders, null, 2), 'utf-8');

    res.status(201).json({
      message: '주문이 완료되었습니다.',
      order: newOrder,
    });
  } catch (error) {
    res.status(400).json({ message: error.message || '주문 처리 중 오류가 발생했습니다.' });
  }
});

// 3. 저장된 주문 내역 조회 API: GET /api/orders
app.get('/api/orders', async (req, res) => {
  try {
    const data = await fs.readFile(ORDERS_FILE, 'utf-8');
    res.json(JSON.parse(data));
  } catch {
    res.json([]); // 아직 주문이 없으면 빈 배열 반환
  }
});

// 4. 상품 추가 API: POST /api/products
app.post('/api/products', async (req, res) => {
  try {
    const { name, price } = req.body;
    const numericPrice = Number(price);

    if (!name || !String(name).trim() || !Number.isInteger(numericPrice) || numericPrice < 0) {
      return res.status(400).json({ message: '상품 이름과 0원 이상의 정수 가격을 입력해 주세요.' });
    }

    const data = await fs.readFile(PRODUCTS_FILE, 'utf-8');
    const products = JSON.parse(data);

    // 새 상품 ID 자동 생성 (예: P04, P05 ...)
    const newId = `P${String(Date.now()).slice(-4)}`;
    const newProduct = {
      id: newId,
      name: String(name).trim(),
      price: numericPrice,
    };

    products.push(newProduct);
    await fs.writeFile(PRODUCTS_FILE, JSON.stringify(products, null, 2), 'utf-8');

    res.status(201).json({ message: '상품이 추가되었습니다.', product: newProduct });
  } catch (error) {
    res.status(500).json({ message: '상품을 추가하지 못했습니다.' });
  }
});

// 5. 상품 수정 API: PUT /api/products/:id
app.put('/api/products/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, price } = req.body;
    const numericPrice = Number(price);

    if (!name || !String(name).trim() || !Number.isInteger(numericPrice) || numericPrice < 0) {
      return res.status(400).json({ message: '올바른 이름과 가격을 입력해 주세요.' });
    }

    const data = await fs.readFile(PRODUCTS_FILE, 'utf-8');
    const products = JSON.parse(data);

    const index = products.findIndex((p) => String(p.id) === String(id));
    if (index === -1) {
      return res.status(404).json({ message: '수정할 상품을 찾을 수 없습니다.' });
    }

    products[index] = {
      ...products[index],
      name: String(name).trim(),
      price: numericPrice,
    };

    await fs.writeFile(PRODUCTS_FILE, JSON.stringify(products, null, 2), 'utf-8');
    res.json({ message: '상품이 수정되었습니다.', product: products[index] });
  } catch (error) {
    res.status(500).json({ message: '상품을 수정하지 못했습니다.' });
  }
});

// 6. 상품 삭제 API: DELETE /api/products/:id
app.delete('/api/products/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const data = await fs.readFile(PRODUCTS_FILE, 'utf-8');
    const products = JSON.parse(data);

    const filtered = products.filter((p) => String(p.id) !== String(id));
    if (filtered.length === products.length) {
      return res.status(404).json({ message: '삭제할 상품을 찾을 수 없습니다.' });
    }

    await fs.writeFile(PRODUCTS_FILE, JSON.stringify(filtered, null, 2), 'utf-8');
    res.json({ message: '상품이 삭제되었습니다.' });
  } catch (error) {
    res.status(500).json({ message: '상품을 삭제하지 못했습니다.' });
  }
});

app.listen(PORT, () => {
  console.log(`바람상점 서버가 실행되었습니다: http://localhost:${PORT}`);
});