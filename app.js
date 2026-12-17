import { filterProducts } from './search.js';
import { addItem, removeItem, setQuantity, summarize } from './cart.js';
import { loadCart, saveCart } from './storage.js';

const productList = document.querySelector('#products');
const cartList = document.querySelector('#cart');
const summaryElement = document.querySelector('#summary');
const messageElement = document.querySelector('#message');
const countElement = document.querySelector('#count');
const searchInput = document.querySelector('#search');
const resetButton = document.querySelector('#reset');
const cartCountElement = document.querySelector('#cart-count');
const viewSections = [...document.querySelectorAll('main > [data-view]')];
const priceFormatter = new Intl.NumberFormat('ko-KR');
const state = { cart: [], products: [] };

function showViewFromHash() {
  const requestedId = window.location.hash.slice(1);
  const activeView = viewSections.find((view) => view.id === requestedId)
    || viewSections.find((view) => view.id === 'about');

  viewSections.forEach((view) => {
    view.hidden = view !== activeView;
  });
}

if (!viewSections.some((view) => view.id === window.location.hash.slice(1))) {
  window.history.replaceState(
    null,
    '',
    `${window.location.pathname}${window.location.search}#about`,
  );
}
window.addEventListener('hashchange', showViewFromHash);
showViewFromHash();

const productPhotos = {
  P01: { src: './images/mug_photo.png', alt: '머그컵 상품 사진' },
  P02: { src: './images/pouch_photo.png', alt: '에코백 상품 사진' },
  P03: { src: './images/note_photo.png', alt: '노트 상품 사진' },
};

function renderProducts(products) {
  productList.replaceChildren();
  countElement.textContent = `상품 ${products.length}개`;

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
    addButton.textContent = '담기';
    let feedbackTimer;
    addButton.addEventListener('click', () => {
      if (!update(() => addItem(state.cart, product.id))) {
        return;
      }

      const addedItem = state.cart.find((item) => item.productId === product.id);
      if (!addedItem) {
        throw new Error(`장바구니에서 상품을 찾을 수 없습니다: ${product.id}`);
      }

      addButton.textContent = `${addedItem.quantity}개 담김`;
      addButton.classList.add('is-added');
      window.clearTimeout(feedbackTimer);
      feedbackTimer = window.setTimeout(() => {
        addButton.textContent = '담기';
        addButton.classList.remove('is-added');
      }, 1200);
    });

    info.append(name, price, addButton);
    card.append(visual, info);
    productList.append(card);
  });
}

function renderCart() {
  cartList.replaceChildren();
  const itemCount = state.cart.reduce((count, item) => count + item.quantity, 0);
  cartCountElement.textContent = String(itemCount);
  cartCountElement.hidden = itemCount === 0;

  const totals = summarize(state.cart, state.products);

  if (state.cart.length === 0) {
    summaryElement.textContent = '장바구니가 비어 있습니다.';
    return;
  }

  summaryElement.textContent =
    `소계 ${priceFormatter.format(totals.subtotal)}원 · 배송비 ${priceFormatter.format(totals.shipping)}원 · 합계 ${priceFormatter.format(totals.payable)}원`;
  state.cart.forEach((item) => {
    const product = state.products.find((candidate) => candidate.id === item.productId);
    if (!product) {
      throw new Error(`상품을 찾을 수 없습니다: ${item.productId}`);
    }

    const row = document.createElement('li');
    const details = document.createElement('span');
    details.textContent = `${product.name} - ${priceFormatter.format(product.price)}원`;

    const quantityId = `quantity-${product.id}`;
    const quantityLabel = document.createElement('label');
    quantityLabel.htmlFor = quantityId;
    quantityLabel.textContent = `${product.name} 수량`;

    const quantityInput = document.createElement('input');
    quantityInput.id = quantityId;
    quantityInput.type = 'number';
    quantityInput.min = '1';
    quantityInput.max = '99';
    quantityInput.step = '1';
    quantityInput.value = item.quantity;
    quantityInput.addEventListener('change', () => {
      update(() => setQuantity(state.cart, item.productId, Number(quantityInput.value)));
    });

    const removeButton = document.createElement('button');
    removeButton.type = 'button';
    removeButton.textContent = `${product.name} 삭제`;
    removeButton.addEventListener('click', () => {
      update(() => removeItem(state.cart, item.productId));
    });

    row.append(details, quantityLabel, quantityInput, removeButton);
    cartList.append(row);
  });
}

function update(change) {
  let failed = false;

  try {
    state.cart = change();
    saveCart(localStorage, state.cart);
  } catch (error) {
    failed = true;
    if (error instanceof RangeError) {
      messageElement.textContent = `${error.message} (1~99 사이의 정수만 입력할 수 있습니다)`;
    } else {
      console.error('장바구니를 업데이트하는 중 오류가 발생했습니다.', error);
      messageElement.textContent = '장바구니를 업데이트하지 못했습니다.';
    }
    messageElement.className = 'error-message';
  }

  renderCart();
  if (!failed) {
    messageElement.textContent = '';
    messageElement.className = '';
  }

  return !failed;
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
    state.products = validProducts;
    const restoredCart = loadCart(localStorage, validProducts);
    state.cart = restoredCart.cart;
    renderCart();

    if (validProducts.length === 0) {
      renderProducts(validProducts);
      messageElement.textContent = restoredCart.warning || '등록된 상품이 없습니다.';
      messageElement.className = '';
      return;
    }

    const originalProducts = validProducts;
    renderProducts(originalProducts);
    messageElement.textContent = restoredCart.warning || '';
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

renderCart();
loadProducts();
