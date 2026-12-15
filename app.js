import { filterProducts } from './search.js';

const productList = document.querySelector('#products');
const messageElement = document.querySelector('#message');
const searchInput = document.querySelector('#search');
const resetButton = document.querySelector('#reset');
const priceFormatter = new Intl.NumberFormat('ko-KR');

const productPhotos = {
  P01: { src: './images/mug_photo.png', alt: '머그컵 상품 사진' },
  P02: { src: './images/pouch_photo.png', alt: '에코백 상품 사진' },
  P03: { src: './images/note_photo.png', alt: '노트 상품 사진' },
};

function renderProducts(products) {
  productList.replaceChildren();

  products.forEach((product) => {
    const card = document.createElement('li');
    card.className = 'product-card';

    const visual = document.createElement('div');
    visual.className = 'product-visual';

    const photoDetails = productPhotos[product.id];
    if (photoDetails) {
      const photo = document.createElement('img');
      photo.className = 'product-photo';
      photo.src = photoDetails.src;
      photo.alt = photoDetails.alt;
      photo.loading = 'lazy';
      visual.append(photo);
    }

    const info = document.createElement('div');
    info.className = 'product-info';

    const name = document.createElement('h3');
    name.textContent = product.name;

    const price = document.createElement('p');
    price.textContent = `${priceFormatter.format(product.price)}원`;

    const addButton = document.createElement('button');
    addButton.type = 'button';
    addButton.textContent = `${product.name} 담기`;

    info.append(name, price, addButton);
    card.append(visual, info);
    productList.append(card);
  });
}

async function loadProducts() {
  try {
    const response = await fetch('./products.json');
    if (!response.ok) {
      messageElement.textContent = `상품 데이터를 불러오지 못했습니다. (HTTP ${response.status})`;
      messageElement.className = 'error-message';
      return;
    }

    const products = await response.json();
    if (!Array.isArray(products)) {
      messageElement.textContent = '상품 데이터 형식이 올바르지 않습니다.';
      messageElement.className = 'error-message';
      return;
    }

    const validProducts = products.filter(
      (product) => product && Number.isInteger(product.price) && product.price >= 0,
    );
    if (validProducts.length === 0) {
      productList.replaceChildren();
      messageElement.textContent = '등록된 상품이 없습니다.';
      messageElement.className = '';
      return;
    }

    const originalProducts = validProducts;
    renderProducts(originalProducts);
    messageElement.textContent = '';
    messageElement.className = '';

    searchInput.addEventListener('input', () => {
      const matchingProducts = filterProducts(originalProducts, searchInput.value);
      renderProducts(matchingProducts);
      messageElement.textContent = matchingProducts.length === 0
        ? '검색 결과가 없습니다. 검색 초기화를 눌러 전체 상품을 보세요.'
        : '';
      messageElement.className = '';
    });

    resetButton.addEventListener('click', () => {
      searchInput.value = '';
      messageElement.textContent = '';
      messageElement.className = '';
      renderProducts(originalProducts);
    });
  } catch (error) {
    console.error('상품 목록을 불러오는 중 오류가 발생했습니다.', error);
    messageElement.textContent = '상품 데이터를 불러오지 못했습니다.';
    messageElement.className = 'error-message';
  }
}

loadProducts();
