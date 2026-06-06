(function loadTtcBookingWidget() {
  const currentScript = document.currentScript;
  const explicitTarget = document.getElementById("ttc-booking-widget");
  const target = explicitTarget || document.querySelector("[data-ttc-booking-widget]");

  if (!target) return;

  const scriptData = currentScript ? currentScript.dataset : {};
  const config = {
    brand: target.dataset.brand || scriptData.brand || "tripclub",
    product: target.dataset.product || scriptData.product || "",
    productName: target.dataset.productName || scriptData.productName || "",
    currency: target.dataset.currency || scriptData.currency || "INR",
    accent: target.dataset.accent || scriptData.accent || "#3159c9",
    apiBase: target.dataset.apiBase || scriptData.apiBase || "mock",
    widgetKey: target.dataset.widgetKey || scriptData.widgetKey || "",
    mode: target.dataset.mode || scriptData.mode || "inline"
  };

  const scriptUrl = new URL(currentScript ? currentScript.src : window.location.href, window.location.href);
  const widgetOrigin = scriptUrl.origin;
  const frameUrl = new URL("embed.html", scriptUrl);
  Object.entries(config).forEach(([key, value]) => {
    if (value) frameUrl.searchParams.set(key, value);
  });
  frameUrl.searchParams.set("host", window.location.hostname);
  frameUrl.searchParams.set("referrer", window.location.href);

  const iframe = document.createElement("iframe");
  iframe.title = "TTC booking widget";
  iframe.src = frameUrl.toString();
  iframe.loading = "lazy";
  iframe.allow = "payment *";
  iframe.style.width = "100%";
  iframe.style.minHeight = config.mode === "compact" ? "560px" : "780px";
  iframe.style.border = "0";
  iframe.style.display = "block";
  iframe.style.background = "transparent";

  target.innerHTML = "";
  target.appendChild(iframe);

  window.addEventListener("message", (event) => {
    if (event.origin !== widgetOrigin) return;
    const message = event.data || {};
    if (message.type === "ttc-widget-resize" && Number(message.height) > 320) {
      iframe.style.minHeight = `${Math.ceil(Number(message.height))}px`;
    }
    if (message.type === "ttc-widget-checkout") {
      target.dispatchEvent(new CustomEvent("ttc:checkout", { detail: message.payload || {} }));
    }
  });
})();
