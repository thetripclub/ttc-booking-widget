const query = new URLSearchParams(window.location.search);
const config = {
  brand: query.get("brand") || "tripclub",
  product: query.get("product") || "PID995184",
  productName: query.get("productName") || "",
  currency: query.get("currency") || "",
  accent: query.get("accent") || "#3159c9",
  apiBase: (query.get("apiBase") || "mock").replace(/\/$/, ""),
  widgetKey: query.get("widgetKey") || "",
  host: query.get("host") || "",
  referrer: query.get("referrer") || ""
};

const state = {
  adults: 1,
  children: 0,
  date: "",
  time: "",
  packageId: "",
  activeTab: "description",
  product: null,
  channelConfig: null,
  quote: null,
  quoteLoading: false,
  hold: null,
  stripe: null,
  stripeElements: null
};

const mockProduct = {
  id: config.product,
  title: config.productName || "HD Best of Siracusa",
  summary: "A private guided experience through Siracusa and Ortygia Island.",
  description:
    "Visit this wonderful town with a professional guide who will lead you to the discovery of the most important beauties of Siracusa and Ortygia Island.",
  itinerary: [
    {
      title: "Siracusa and Ortygia",
      description:
        "Meet your guide in the city center, continue to the Archaeological Park, then return to Ortygia Island for a guided walking tour."
    }
  ],
  logistics: {
    meetingPoints: [{ label: "Siracusa city centre", address: "Central meeting point confirmed after booking" }]
  },
  duration: { durationLength: "4", durationType: "hours" },
  rating: "4.8",
  images: [
    "https://images.unsplash.com/photo-1568322445389-f64ac2515020?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1523906834658-6e24ef2386f9?auto=format&fit=crop&w=900&q=80"
  ],
  inclusions: [
    "Taxi service for round trip transfers to the Archaeological Park",
    "Licensed tourist guide half day",
    "Booking fees",
    "VAT"
  ],
  exclusions: ["Admission fees", "Meals and beverages", "Gratuities and tips"],
  cancellation: { remarks: "Non-refundable" },
  packages: [
    {
      id: "ACTPKG1001",
      name: "Private Tour",
      mode: "Private",
      availableDates: ["2026-06-19", "2026-06-20", "2026-06-21", "2026-06-22"],
      unavailableDates: [],
      availableOn: [],
      times: ["08:30", "09:00", "14:00", "14:30"],
      minPax: 1,
      maxPax: 7,
      timeApplicable: true
    }
  ]
};

const mockChannelConfig = {
  brand: {
    id: config.brand,
    name: config.brand.replace(/-/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()),
    logoUrl: ""
  },
  theme: { accent: config.accent, poweredByLabel: "TTC Booking" },
  currency: { default: "EUR", supported: ["EUR", "USD", "AED", "INR"] },
  locale: "en-GB",
  checkout: { requirePhone: true, confirmationMode: "instant" }
};

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

const apiHeaders = () => ({
  "Content-Type": "application/json",
  "x-widget-key": config.widgetKey,
  "x-widget-host": config.host
});

async function api(path, options = {}) {
  if (config.apiBase === "mock") throw new Error("Mock API call requested");
  const response = await fetch(`${config.apiBase}${path}`, {
    ...options,
    headers: { ...apiHeaders(), ...(options.headers || {}) }
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.message || `Request failed with status ${response.status}`);
  return payload;
}

function money(amount) {
  const currency = config.currency || state.channelConfig?.currency?.default || "INR";
  return new Intl.NumberFormat(state.channelConfig?.locale || undefined, {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "INR" ? 0 : 2
  }).format(Number(amount || 0));
}

function applyTheme() {
  const theme = state.channelConfig?.theme || {};
  const variables = {
    "--accent": theme.accent || config.accent,
    "--accent-text": theme.accentText || "#ffffff",
    "--surface": theme.surface || "#ffffff",
    "--page": theme.page || "#f5f7fb",
    "--ink": theme.text || "#263246",
    "--muted": theme.muted || "#657287",
    "--line": theme.border || "#dfe5ef",
    "--radius": `${Number(theme.radius ?? 8)}px`,
    "--font-family": theme.fontFamily || "Inter, ui-sans-serif, system-ui, sans-serif"
  };
  Object.entries(variables).forEach(([name, value]) => document.documentElement.style.setProperty(name, value));

  const logo = document.getElementById("brandLogo");
  const logoUrl = state.channelConfig?.brand?.logoUrl || theme.logoUrl || "";
  if (logoUrl) {
    logo.src = logoUrl;
    logo.alt = state.channelConfig.brand.name;
    logo.hidden = false;
  }
  document.querySelector(".powered strong").textContent = theme.poweredByLabel || "TTC Booking";
}

async function loadChannelConfig() {
  if (config.apiBase === "mock") return mockChannelConfig;
  return api("/config");
}

async function fetchProduct() {
  if (config.apiBase === "mock") return mockProduct;
  return api(`/products/${encodeURIComponent(config.product)}`);
}

function selectedPackage() {
  return state.product?.packages?.find((pkg) => pkg.id === state.packageId) || state.product?.packages?.[0] || null;
}

function buildDates(pkg) {
  if (pkg.availableDates?.length) return pkg.availableDates.slice(0, 12);
  const allowedDays = (pkg.availableOn || []).map((day) => String(day).toLowerCase());
  const blocked = new Set(pkg.unavailableDates || []);
  const dates = [];
  const cursor = new Date();
  cursor.setUTCHours(0, 0, 0, 0);
  for (let offset = 0; offset < 90 && dates.length < 12; offset += 1) {
    const candidate = new Date(cursor);
    candidate.setUTCDate(cursor.getUTCDate() + offset);
    const iso = candidate.toISOString().slice(0, 10);
    const weekday = new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "UTC" })
      .format(candidate)
      .toLowerCase();
    if (!blocked.has(iso) && (!allowedDays.length || allowedDays.includes(weekday))) dates.push(iso);
  }
  return dates;
}

function configurePackage(resetSelections = true) {
  const pkg = selectedPackage();
  if (!pkg) return;
  const dates = buildDates(pkg);
  if (resetSelections || !dates.includes(state.date)) state.date = dates[0] || "";
  if (resetSelections || !pkg.times.includes(state.time)) state.time = pkg.times[0] || "";
  const totalPax = state.adults + state.children;
  if (totalPax > pkg.maxPax) state.children = Math.max(0, pkg.maxPax - state.adults);
  renderPackages();
  renderDates();
  renderTimes();
  renderSummary();
  requestQuote();
}

function renderProduct() {
  const product = state.product;
  const brandName = state.channelConfig?.brand?.name || config.brand;
  document.getElementById("brandLabel").textContent = `${brandName} booking`;
  document.getElementById("productTitle").textContent = product.title;
  document.getElementById("summaryProduct").textContent = product.title;

  const currencySelect = document.getElementById("currencySelect");
  currencySelect.innerHTML = (state.channelConfig?.currency?.supported || [config.currency])
    .map((currency) => `<option value="${escapeHtml(currency)}">${escapeHtml(currency)}</option>`)
    .join("");
  currencySelect.value = config.currency;

  document.getElementById("mediaStrip").innerHTML = (product.images || [])
    .slice(0, 2)
    .map((src, index) => `<img src="${escapeHtml(src)}" alt="${escapeHtml(product.title)} photo ${index + 1}" />`)
    .join("");
  document.getElementById("includedList").innerHTML = (product.inclusions || [])
    .map((item) => `<li>${escapeHtml(item)}</li>`)
    .join("");
  document.getElementById("excludedList").innerHTML = (product.exclusions || [])
    .map((item) => `<li>${escapeHtml(item)}</li>`)
    .join("");

  state.packageId = product.packages?.[0]?.id || "";
  renderTab();
  configurePackage(true);
  postResize();
}

function renderPackages() {
  const packages = state.product?.packages || [];
  document.getElementById("packageSection").hidden = packages.length <= 1;
  document.getElementById("packageSelect").innerHTML = packages
    .map(
      (pkg) =>
        `<option value="${escapeHtml(pkg.id)}" ${pkg.id === state.packageId ? "selected" : ""}>${escapeHtml(pkg.name)}</option>`
    )
    .join("");
  const pkg = selectedPackage();
  document.getElementById("packageName").textContent = pkg?.name || "Package";
  document.getElementById("capacityNote").textContent = pkg
    ? `Can be booked for ${pkg.minPax} to ${pkg.maxPax} passengers`
    : "";
}

function renderDates() {
  const pkg = selectedPackage();
  const dates = pkg ? buildDates(pkg) : [];
  const locale = state.channelConfig?.locale || undefined;
  const formatter = new Intl.DateTimeFormat(locale, { day: "2-digit", month: "short", timeZone: "UTC" });
  document.getElementById("dateTitle").textContent = state.date
    ? new Intl.DateTimeFormat(locale, { day: "2-digit", month: "long", year: "numeric", timeZone: "UTC" }).format(
        new Date(`${state.date}T00:00:00Z`)
      )
    : "Choose a date";
  document.getElementById("dateRow").innerHTML = dates
    .map((date) => {
      const label = formatter.format(new Date(`${date}T00:00:00Z`));
      return `<button type="button" class="date-chip ${date === state.date ? "is-active" : ""}" data-date="${date}">${escapeHtml(label)}</button>`;
    })
    .join("");
}

function renderTimes() {
  const times = selectedPackage()?.times || [];
  document.getElementById("timeGrid").innerHTML = times.length
    ? times
        .map(
          (time) =>
            `<button type="button" class="time-chip ${time === state.time ? "is-active" : ""}" data-time="${escapeHtml(time)}">${escapeHtml(time)}</button>`
        )
        .join("")
    : '<span class="muted-copy">Start time confirmed after booking.</span>';
}

function renderTab() {
  const product = state.product;
  const duration = [product.duration?.durationLength, product.duration?.durationType].filter(Boolean).join(" ");
  const meeting = (product.logistics?.meetingPoints || [])
    .map((point) => [point.label, point.address].filter(Boolean).join(" - "))
    .join(". ");
  const itinerary = (product.itinerary || [])
    .map((item) => [item.title, item.description].filter(Boolean).join(": "))
    .join(" ");
  const content = {
    description: product.description || product.summary,
    itinerary: itinerary || product.description || product.summary,
    meeting: meeting || "Meeting instructions are provided after booking."
  }[state.activeTab];
  document.getElementById("tabContent").innerHTML = `
    <div class="meta-row">
      ${duration ? `<span>${escapeHtml(duration)}</span>` : ""}
      ${product.rating ? `<span>${escapeHtml(product.rating)} / 5</span>` : ""}
    </div>
    <p>${escapeHtml(content || "")}</p>
  `;
}

function renderSummary() {
  const pkg = selectedPackage();
  const totalPax = state.adults + state.children;
  document.getElementById("adultOutput").textContent = state.adults;
  document.getElementById("childOutput").textContent = state.children;
  document.getElementById("summaryTime").textContent = state.time || "Flexible";
  document.getElementById("summaryDate").textContent = state.date
    ? `${new Intl.DateTimeFormat(state.channelConfig?.locale || undefined, {
        weekday: "short",
        day: "2-digit",
        month: "long",
        year: "numeric",
        timeZone: "UTC"
      }).format(new Date(`${state.date}T00:00:00Z`))} · ${totalPax} passenger${totalPax === 1 ? "" : "s"}`
    : "Select date and time";
  document.getElementById("farePrice").textContent = state.quoteLoading
    ? "Updating"
    : state.quote
      ? money(state.quote.pricing.total)
      : "-";
  document.getElementById("summaryTotal").textContent = state.quote ? money(state.quote.pricing.total) : "-";
  document.getElementById("checkoutButton").disabled = !state.quote || !pkg;
}

let quoteTimer;
function requestQuote() {
  clearTimeout(quoteTimer);
  state.quote = null;
  state.hold = null;
  state.quoteLoading = true;
  renderSummary();
  quoteTimer = setTimeout(async () => {
    try {
      if (config.apiBase === "mock") {
        const rates = { EUR: 409, USD: 445, AED: 1635, INR: 36900 };
        const currency = config.currency || "EUR";
        state.quote = {
          quoteToken: "mock-quote",
          pricing: {
            currency,
            adultCount: state.adults,
            childCount: state.children,
            totalPax: state.adults + state.children,
            total: rates[currency] * state.adults + rates[currency] * 0.65 * state.children
          }
        };
      } else {
        state.quote = await api("/quote", {
          method: "POST",
          body: JSON.stringify({
            productId: state.product.id,
            packageId: state.packageId,
            date: state.date,
            time: state.time,
            adults: state.adults,
            children: state.children,
            currency: config.currency
          })
        });
      }
      clearError();
    } catch (error) {
      showError(error.message);
    } finally {
      state.quoteLoading = false;
      renderSummary();
    }
  }, 250);
}

function showError(message, target = "formError") {
  document.getElementById(target).textContent = message || "";
}

function clearError() {
  showError("");
  showError("", "paymentError");
}

function validateCustomerForm() {
  const customer = {
    firstName: document.getElementById("firstName").value.trim(),
    lastName: document.getElementById("lastName").value.trim(),
    email: document.getElementById("email").value.trim(),
    phone: document.getElementById("phone").value.trim()
  };
  if (!customer.firstName) throw new Error("First name is required");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)) throw new Error("A valid email is required");
  if (state.channelConfig.checkout?.requirePhone && !customer.phone) throw new Error("Phone number is required");
  if (!document.getElementById("termsAccepted").checked) throw new Error("Please accept the booking terms");
  return customer;
}

async function reserveAndPay() {
  const button = document.getElementById("reserveButton");
  try {
    clearError();
    const customer = validateCustomerForm();
    if (!state.quote) throw new Error("The quote is not ready");
    button.disabled = true;
    button.textContent = "Creating reservation";

    if (config.apiBase === "mock") {
      state.hold = { bookingId: `WBK${Date.now()}`, holdToken: "mock-hold" };
      showSuccess(state.hold.bookingId, "Mock payment completed.");
      return;
    }

    state.hold = await api("/hold", {
      method: "POST",
      body: JSON.stringify({
        quoteToken: state.quote.quoteToken,
        customer,
        pageUrl: config.referrer,
        referrer: document.referrer,
        host: config.host
      })
    });
    button.textContent = "Opening payment";
    const order = await api("/checkout/order", {
      method: "POST",
      body: JSON.stringify({ holdToken: state.hold.holdToken })
    });
    await launchPayment(order);
  } catch (error) {
    showError(error.message);
  } finally {
    button.disabled = false;
    button.textContent = "Reserve and pay";
  }
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      if (existing.dataset.loaded === "true") resolve();
      else existing.addEventListener("load", resolve, { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.addEventListener("load", () => {
      script.dataset.loaded = "true";
      resolve();
    });
    script.addEventListener("error", () => reject(new Error("Payment library could not be loaded")));
    document.head.appendChild(script);
  });
}

async function launchPayment(order) {
  if (order.gateway === "razorpay") return launchRazorpay(order);
  if (order.gateway === "stripe") return mountStripe(order);
  throw new Error("Online payment is not configured for this brand");
}

async function launchRazorpay(order) {
  await loadScript("https://checkout.razorpay.com/v1/checkout.js");
  const customer = validateCustomerForm();
  const checkout = new window.Razorpay({
    key: order.capabilities?.key_id,
    order_id: order.order.order_id,
    amount: order.order.amount,
    currency: order.order.currency,
    name: state.channelConfig.brand.name,
    description: state.product.title,
    prefill: {
      name: `${customer.firstName} ${customer.lastName}`.trim(),
      email: customer.email,
      contact: customer.phone
    },
    theme: { color: state.channelConfig.theme?.accent || config.accent },
    handler: async (response) => {
      try {
        const verified = await verifyPayment({
          payment_id: response.razorpay_payment_id,
          order_id: response.razorpay_order_id,
          signature: response.razorpay_signature,
          method: "razorpay"
        });
        showSuccess(verified.bookingId);
      } catch (error) {
        showError(error.message, "paymentError");
      }
    }
  });
  checkout.on("payment.failed", (response) => {
    showError(response.error?.description || "Payment failed", "paymentError");
  });
  checkout.open();
}

async function mountStripe(order) {
  await loadScript("https://js.stripe.com/v3/");
  state.stripe = window.Stripe(order.capabilities?.key_id);
  state.stripeElements = state.stripe.elements({
    clientSecret: order.order.client_secret,
    appearance: {
      variables: {
        colorPrimary: state.channelConfig.theme?.accent || config.accent,
        borderRadius: `${Number(state.channelConfig.theme?.radius ?? 8)}px`
      }
    }
  });
  const paymentElement = state.stripeElements.create("payment");
  paymentElement.mount("#stripePaymentElement");
  document.getElementById("stripePaymentPanel").hidden = false;
  document.getElementById("checkoutForm").hidden = true;
  postResize();
}

async function confirmStripePayment() {
  const button = document.getElementById("stripePayButton");
  try {
    button.disabled = true;
    const result = await state.stripe.confirmPayment({
      elements: state.stripeElements,
      redirect: "if_required",
      confirmParams: { return_url: window.location.href }
    });
    if (result.error) throw new Error(result.error.message);
    const intent = result.paymentIntent;
    const verified = await verifyPayment({
      payment_id: intent.id,
      order_id: intent.id,
      method: "stripe"
    });
    showSuccess(verified.bookingId);
  } catch (error) {
    showError(error.message, "paymentError");
  } finally {
    button.disabled = false;
  }
}

async function verifyPayment(payment) {
  return api("/checkout/verify", {
    method: "POST",
    body: JSON.stringify({ holdToken: state.hold.holdToken, payment })
  });
}

function showSuccess(bookingId, note = "") {
  document.getElementById("checkoutForm").hidden = true;
  document.getElementById("stripePaymentPanel").hidden = true;
  document.getElementById("checkoutButton").hidden = true;
  document.getElementById("successPanel").hidden = false;
  document.getElementById("successMessage").textContent = `Reference ${bookingId}. ${note}`.trim();
  window.parent.postMessage(
    {
      type: "ttc-widget-checkout",
      payload: { bookingId, status: "confirmed", brandId: config.brand, productId: state.product.id }
    },
    "*"
  );
  postResize();
}

function changePax(type, delta) {
  const pkg = selectedPackage();
  if (!pkg) return;
  if (type === "adults") state.adults = Math.max(1, state.adults + delta);
  if (type === "children") state.children = Math.max(0, state.children + delta);
  const total = state.adults + state.children;
  if (total > pkg.maxPax) {
    if (type === "adults") state.adults -= delta;
    if (type === "children") state.children -= delta;
    return;
  }
  renderSummary();
  requestQuote();
}

function bindEvents() {
  document.addEventListener("click", (event) => {
    const dateButton = event.target.closest("[data-date]");
    const timeButton = event.target.closest("[data-time]");
    const tabButton = event.target.closest("[data-tab]");
    if (dateButton) {
      state.date = dateButton.dataset.date;
      renderDates();
      renderSummary();
      requestQuote();
    }
    if (timeButton) {
      state.time = timeButton.dataset.time;
      renderTimes();
      renderSummary();
      requestQuote();
    }
    if (tabButton) {
      state.activeTab = tabButton.dataset.tab;
      document.querySelectorAll("[data-tab]").forEach((button) => {
        button.classList.toggle("is-active", button === tabButton);
      });
      renderTab();
    }
    if (event.target.closest("#minusAdults")) changePax("adults", -1);
    if (event.target.closest("#plusAdults")) changePax("adults", 1);
    if (event.target.closest("#minusChildren")) changePax("children", -1);
    if (event.target.closest("#plusChildren")) changePax("children", 1);
  });

  document.getElementById("packageSelect").addEventListener("change", (event) => {
    state.packageId = event.target.value;
    configurePackage(true);
  });
  document.getElementById("currencySelect").addEventListener("change", (event) => {
    config.currency = event.target.value;
    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.set("currency", config.currency);
    window.history.replaceState({}, "", nextUrl);
    requestQuote();
  });
  document.getElementById("checkoutButton").addEventListener("click", () => {
    document.getElementById("checkoutForm").hidden = false;
    document.getElementById("checkoutButton").hidden = true;
    postResize();
  });
  document.getElementById("reserveButton").addEventListener("click", reserveAndPay);
  document.getElementById("stripePayButton").addEventListener("click", confirmStripePayment);
}

function postResize() {
  window.parent.postMessage({ type: "ttc-widget-resize", height: document.documentElement.scrollHeight }, "*");
}

async function boot() {
  bindEvents();
  try {
    if (config.apiBase !== "mock" && !config.widgetKey) throw new Error("Widget key is missing");
    state.channelConfig = await loadChannelConfig();
    config.brand = state.channelConfig.brand.id;
    config.currency =
      (state.channelConfig.currency.supported || []).includes(config.currency)
        ? config.currency
        : state.channelConfig.currency.default;
    applyTheme();
    state.product = await fetchProduct();
    renderProduct();
  } catch (error) {
    document.getElementById("app").innerHTML = `<div class="error-state">${escapeHtml(error.message || "Could not load booking widget.")}</div>`;
  }
}

window.addEventListener("resize", postResize);
boot();
