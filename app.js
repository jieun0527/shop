import { filterProducts } from './search.js';
import { addItem, removeItem, setQuantity, summarize } from './cart.js';
import { loadCart, saveCart } from './storage.js';

const productList = document.querySelector('#products');
const cartList = document.querySelector('#cart');
const cartLayoutElement = document.querySelector('.cart-layout');
const summaryCardElement = document.querySelector('.order-summary-card');
const summaryElement = document.querySelector('#summary');
const checkoutButton = document.querySelector('#checkout-button');
const orderMessageElement = document.querySelector('#order-message');
const messageElement = document.querySelector('#message');
const countElement = document.querySelector('#count');
const searchInput = document.querySelector('#search');
const resetButton = document.querySelector('#reset');
const cartCountElement = document.querySelector('#cart-count');
const viewSections = [...document.querySelectorAll('main > [data-view]')];
const priceFormatter = new Intl.NumberFormat('ko-KR');
const state = { cart: [], products: [] };

checkoutButton.addEventListener('click', async () => {
  if (state.cart.length === 0) return;

  checkoutButton.disabled = true;
  orderMessageElement.textContent = '주문을 처리하는 중입니다...';

  try {
    const response = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: state.cart.map((item) => ({
          id: item.productId,
          quantity: item.quantity,
        })),
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || '주문에 실패했습니다.');
    }

    // 주문 성공 시 장바구니 비우기
    state.cart = [];
    saveCart(localStorage, state.cart);
    renderCart();

    orderMessageElement.textContent =
      `주문 완료! 주문번호: ${result.order.orderId} / 결제 금액: ${priceFormatter.format(result.order.totalPrice)}원`;
  } catch (error) {
    orderMessageElement.textContent = `오류: ${error.message}`;
    checkoutButton.disabled = false;
  }
});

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

function createSummaryRow(labelText, amount, className) {
  const row = document.createElement('div');
  row.className = className;

  const label = document.createElement('span');
  label.className = 'summary-label';
  label.textContent = labelText;

  const value = document.createElement('span');
  value.className = 'summary-value';
  value.textContent = amount;

  row.append(label, value);
  return row;
}

function renderCart() {
  cartList.replaceChildren();
  const itemCount = state.cart.reduce((count, item) => count + item.quantity, 0);
  cartCountElement.textContent = String(itemCount);
  cartCountElement.hidden = itemCount === 0;
  cartLayoutElement.classList.toggle('is-empty', state.cart.length === 0);
  summaryCardElement.hidden = state.cart.length === 0;
  checkoutButton.disabled = state.cart.length === 0;
  summaryElement.replaceChildren();
  orderMessageElement.textContent = '';

  const totals = summarize(state.cart, state.products);

  if (state.cart.length === 0) {
    const emptyState = document.createElement('li');
    emptyState.className = 'cart-empty';

    const emptyMessage = document.createElement('p');
    emptyMessage.textContent = '장바구니가 비어 있어요.';

    const browseLink = document.createElement('a');
    browseLink.className = 'empty-cart-link';
    browseLink.href = '#products-area';
    browseLink.textContent = '상품 보러가기';

    emptyState.append(emptyMessage, browseLink);
    cartList.append(emptyState);
    return;
  }

  const divider = document.createElement('hr');
  divider.className = 'summary-divider';
  summaryElement.append(
    createSummaryRow('소계', `${priceFormatter.format(totals.subtotal)}원`, 'summary-row'),
    createSummaryRow('배송비', `${priceFormatter.format(totals.shipping)}원`, 'summary-row'),
    divider,
    createSummaryRow('합계', `${priceFormatter.format(totals.payable)}원`, 'summary-total'),
  );

  state.cart.forEach((item) => {
    const product = state.products.find((candidate) => candidate.id === item.productId);
    if (!product) {
      throw new Error(`상품을 찾을 수 없습니다: ${item.productId}`);
    }

    const row = document.createElement('li');
    row.className = 'cart-item';

    const details = document.createElement('div');
    details.className = 'cart-item-main';

    const photoDetails = productPhotos[product.id];
    if (photoDetails) {
      const photo = document.createElement('img');
      photo.className = 'cart-item-photo';
      photo.src = photoDetails.src;
      photo.alt = photoDetails.alt;
      photo.loading = 'lazy';
      details.append(photo);
    }

    const productDetails = document.createElement('div');
    productDetails.className = 'cart-item-details';

    const name = document.createElement('h3');
    name.className = 'cart-item-name';
    name.textContent = product.name;

    const unitPrice = document.createElement('p');
    unitPrice.className = 'cart-item-unit-price';
    unitPrice.textContent = `${priceFormatter.format(product.price)}원 / 개`;
    productDetails.append(name, unitPrice);
    details.append(productDetails);

    const quantityId = `quantity-${product.id}`;
    const quantityLabel = document.createElement('label');
    quantityLabel.htmlFor = quantityId;
    quantityLabel.className = 'sr-only';
    quantityLabel.textContent = `${product.name} 수량`;

    const quantityInput = document.createElement('input');
    quantityInput.id = quantityId;
    quantityInput.className = 'cart-quantity-input';
    quantityInput.type = 'number';
    quantityInput.min = '1';
    quantityInput.max = '99';
    quantityInput.step = '1';
    quantityInput.value = item.quantity;
    quantityInput.addEventListener('change', () => {
      update(() => setQuantity(state.cart, item.productId, Number(quantityInput.value)));
    });

    const quantityControl = document.createElement('div');
    quantityControl.className = 'cart-quantity-control';
    quantityControl.append(quantityLabel, quantityInput);

    const lineTotal = document.createElement('span');
    lineTotal.className = 'cart-item-total';
    lineTotal.textContent =
      `${priceFormatter.format(summarize([item], state.products).subtotal)}원`;

    const removeButton = document.createElement('button');
    removeButton.type = 'button';
    removeButton.className = 'cart-remove-button';
    removeButton.textContent = '삭제';
    removeButton.setAttribute('aria-label', `${product.name} 삭제`);
    removeButton.addEventListener('click', () => {
      update(() => removeItem(state.cart, item.productId));
    });

    const actions = document.createElement('div');
    actions.className = 'cart-item-actions';
    actions.append(quantityControl, lineTotal, removeButton);

    row.append(details, actions);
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
    const response = await fetch('/api/products');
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
