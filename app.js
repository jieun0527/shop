const productList = document.querySelector('#product-list');
const priceFormatter = new Intl.NumberFormat('ko-KR');

const productPhotos = {
  머그컵: { src: './images/mug_photo.png', alt: '머그컵 상품 사진' },
  에코백: { src: './images/pouch_photo.png', alt: '에코백 상품 사진' },
  노트: { src: './images/note_photo.png', alt: '노트 상품 사진' },
};

function renderProducts(products) {
  productList.replaceChildren();

  products.forEach((product) => {
    const card = document.createElement('article');
    card.className = 'product-card';

    const visual = document.createElement('div');
    visual.className = 'product-visual';

    const photo = document.createElement('img');
    photo.className = 'product-photo';
    photo.src = productPhotos[product.name].src;
    photo.alt = productPhotos[product.name].alt;
    photo.loading = 'lazy';
    visual.append(photo);

    const info = document.createElement('div');
    info.className = 'product-info';

    const name = document.createElement('h3');
    name.textContent = product.name;

    const price = document.createElement('p');
    price.textContent = `${priceFormatter.format(product.price)}원`;

    info.append(name, price);
    card.append(visual, info);
    productList.append(card);
  });
}

async function loadProducts() {
  try {
    const response = await fetch('./products.json');
    if (!response.ok) {
      throw new Error(`상품 목록을 불러오지 못했습니다. (${response.status})`);
    }

    const products = await response.json();
    if (!Array.isArray(products)) {
      throw new Error('상품 목록 데이터 형식이 올바르지 않습니다.');
    }

    renderProducts(products);
  } catch (error) {
    console.error('상품 목록을 불러오는 중 오류가 발생했습니다.', error);
    const message = document.createElement('p');
    message.className = 'error-message';
    message.textContent = '상품을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.';
    productList.replaceChildren(message);
  }
}

loadProducts();
