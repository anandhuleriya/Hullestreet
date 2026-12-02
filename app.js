const SUPABASE_URL = "https://rlmohmhfibhrdlptegtp.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_7aEKsn2s8qNrYYwe-GMkXw_fFkjNSik";
const STORAGE_BUCKET = "product-emage";
const INSTAGRAM_URL = "https://www.instagram.com/anandhuleriya?lqvp=aHgwdjhwMndkbnY=";
const REF_STORAGE_KEY = "hulle_creator_ref";
const CUSTOMER_ACCT_KEY = "hulle_customer_account";
const CUSTOMER_CREDS_MAP_KEY = "hulle_customer_accounts_by_user";
const LIFETIME_REPEAT_RATE = 5;
const PRODUCT_LIFE_OVERRIDE_KEY = "hulle_product_lifetime_comm";
const ADMIN_PROD_URL_KEY = "hulle_admin_product_urls";
const PRODUCT_SIZES_OVERRIDE_KEY = "hulle_product_sizes_map";
const PRODUCT_GALLERY_MAP_KEY = "hulle_product_gallery_map";
const PRODUCT_GRID_COLS_KEY = "hulle_product_grid_cols";
let activeGridCols = 4;

function getSavedGridCols() {
  try {
    const val = Number(localStorage.getItem(PRODUCT_GRID_COLS_KEY) || 4);
    return [2, 3, 4].includes(val) ? val : 4;
  } catch {
    return 4;
  }
}

function applyProductGridCols(cols) {
  const valid = [2, 3, 4].includes(Number(cols)) ? Number(cols) : 4;
  activeGridCols = valid;
  try {
    localStorage.setItem(PRODUCT_GRID_COLS_KEY, String(valid));
  } catch {}

  const grid = document.getElementById("products");
  if (grid) {
    grid.style.display = "grid";
    grid.style.gap = valid === 4 ? "10px" : "14px";
    // On narrow phones (<520px), cap at 2 or 3 so cards don't become microscopic, while >=520px honors 2, 3, or 4 per row
    const isNarrow = window.innerWidth < 520;
    const effectiveCols = isNarrow ? Math.min(valid, 3) : valid;
    grid.style.gridTemplateColumns = `repeat(${effectiveCols}, minmax(0, 1fr))`;
  }

  document.querySelectorAll("#gridColsSwitcher [data-grid-cols]").forEach(btn => {
    const bCols = Number(btn.dataset.gridCols);
    btn.classList.toggle("btn-primary", bCols === valid);
  });
}

function openProductDetailModal(productId) {
  const prod = products.find(item => String(item.id) === String(productId));
  if (!prod) return;

  const modal = document.getElementById("productDetailModal");
  const titleEl = document.getElementById("detailModalTitle");
  const bodyEl = document.getElementById("productDetailBody");
  if (!modal || !bodyEl) return;

  const imgs = getEffectiveProductImages(prod);
  const sizes = getEffectiveProductSizes(prod);
  const prodType = String(prod.product_type || prod.type || "original").toLowerCase();
  const payoutMode = String(prod.payout_mode || (prodType === "original" ? "original_50_50" : "split_commission"));
  const isDirectExternal = payoutMode === "direct_link";
  const isOriginal = prodType === "original";
  const isCustomise = isCustomiseProduct(prod);
  const affUrl = prod.affiliate_link || prod.affiliate_url || INSTAGRAM_URL;

  if (titleEl) titleEl.textContent = prod.name || "Product Details";

  const thumbsHtml = imgs.length > 1
    ? `<div id="detailThumbStrip" style="display:flex; gap:8px; overflow-x:auto; margin-top:10px;">
        ${imgs.map((u, idx) => `
          <img src="${escapeHTML(u)}" alt="Photo ${idx + 1}" data-detail-thumb="${idx}"
            style="width:58px; height:58px; object-fit:cover; border-radius:8px; cursor:pointer; flex:0 0 auto; border:2px solid ${idx === 0 ? "#f59e0b" : "rgba(255,255,255,0.16)"};" />
        `).join("")}
      </div>`
    : "";

  const ctaHtml = isDirectExternal
    ? `<a href="${escapeHTML(affUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary full-width" style="text-align:center;">Open Partner Pick Link</a>`
    : `<button type="button" class="btn btn-primary full-width" data-detail-order-now="${escapeHTML(prod.id)}">Order Now — ${money(prod.price)}</button>`;

  bodyEl.innerHTML = `
    <div style="text-align:center; background:#14171f; border-radius:12px; padding:10px;">
      <img id="detailMainImg" src="${escapeHTML(imgs[0] || FALLBACK_IMAGE)}" alt="${escapeHTML(prod.name)}"
        style="max-height:300px; width:100%; object-fit:contain; border-radius:8px; cursor:pointer;" data-detail-zoom="0" />
    </div>
    ${thumbsHtml}
    <div style="margin-top:14px; display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
      <span class="tag ${isOriginal || isCustomise ? "original" : "affiliate"}">${isCustomise ? "Customise" : isOriginal ? "HULLE Original" : isDirectExternal ? "Partner Pick" : "Creator Pick"}</span>
      <strong class="price" style="font-size:1.25rem;">${money(prod.price)}</strong>
    </div>
    <h3 style="margin:10px 0 6px;">${escapeHTML(prod.name)}</h3>
    <div class="muted" style="font-size:0.85rem; margin-bottom:10px;">
      ${prod.category ? `Category: <strong>${escapeHTML(prod.category)}</strong> &bull; ` : ""}
      Sizes: <strong>${escapeHTML(sizes.join(", "))}</strong>
    </div>
    <p style="margin:0 0 14px; line-height:1.5; white-space:pre-line;">${escapeHTML(prod.description || "No description available.")}</p>
    <div style="display:flex; gap:8px; flex-wrap:wrap;">
      ${ctaHtml}
      ${imgs.length > 1 ? `<button type="button" class="btn btn-small full-width" data-open-gallery="${escapeHTML(prod.id)}">Open Full Gallery (${imgs.length} Photos)</button>` : ""}
    </div>
  `;

  let currentDetailIdx = 0;
  const mainImgEl = bodyEl.querySelector("#detailMainImg");
  const thumbStripEl = bodyEl.querySelector("#detailThumbStrip");

  if (mainImgEl) {
    mainImgEl.addEventListener("click", () => {
      openProductGalleryModal(prod.id, currentDetailIdx);
    });
  }

  if (thumbStripEl && mainImgEl) {
    thumbStripEl.addEventListener("click", ev => {
      const t = ev.target;
      if (t instanceof HTMLElement && t.dataset.detailThumb !== undefined) {
        currentDetailIdx = Number(t.dataset.detailThumb) || 0;
        mainImgEl.src = imgs[currentDetailIdx] || FALLBACK_IMAGE;
        thumbStripEl.querySelectorAll("[data-detail-thumb]").forEach((el, i) => {
          if (el instanceof HTMLElement) {
            el.style.borderColor = i === currentDetailIdx ? "#f59e0b" : "rgba(255,255,255,0.16)";
          }
        });
      }
    });
  }

  bodyEl.querySelector("[data-detail-order-now]")?.addEventListener("click", () => {
    modal.classList.add("hidden");
    openCustomerOrderModal(prod.id);
  });

  modal.classList.remove("hidden");
}


function getProductGalleryMap() {
  try {
    const raw = localStorage.getItem(PRODUCT_GALLERY_MAP_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function setProductGalleryImages(productId, urls) {
  if (!productId) return;
  try {
    const map = getProductGalleryMap();
    const cleaned = Array.from(
      new Set(
        (Array.isArray(urls) ? urls : [])
          .map(u => String(u || "").trim())
          .filter(Boolean)
      )
    );
    if (cleaned.length > 0) {
      map[String(productId)] = cleaned;
    } else {
      delete map[String(productId)];
    }
    localStorage.setItem(PRODUCT_GALLERY_MAP_KEY, JSON.stringify(map));
  } catch {}
}

function getEffectiveProductImages(product) {
  const map = getProductGalleryMap();
  const localList = product?.id ? map[String(product.id)] : null;
  const dbList = Array.isArray(product?.gallery_urls)
    ? product.gallery_urls
    : typeof product?.gallery_urls === "string"
      ? product.gallery_urls.split(",").map(s => s.trim()).filter(Boolean)
      : [];

  const combined = [];
  const seen = new Set();

  if (Array.isArray(localList)) {
    localList.forEach(u => {
      const s = String(u || "").trim();
      if (s && !seen.has(s)) {
        seen.add(s);
        combined.push(s);
      }
    });
  }

  dbList.forEach(u => {
    const s = String(u || "").trim();
    if (s && !seen.has(s)) {
      seen.add(s);
      combined.push(s);
    }
  });

  const primary = String(product?.image_url || "").trim();
  if (primary && !seen.has(primary)) {
    seen.add(primary);
    combined.unshift(primary);
  }

  return combined.length ? combined : [FALLBACK_IMAGE];
}

function openProductGalleryModal(productId, startIndex = 0) {
  const prod = products.find(item => String(item.id) === String(productId));
  if (!prod) return;
  const imgs = getEffectiveProductImages(prod);
  const modal = document.getElementById("productGalleryModal");
  const titleEl = document.getElementById("galleryModalTitle");
  const mainImg = document.getElementById("galleryMainImage");
  const thumbStrip = document.getElementById("galleryThumbStrip");
  if (!modal || !mainImg || !thumbStrip) return;

  if (titleEl) titleEl.textContent = `${prod.name} (${imgs.length} Photos)`;
  let currentIdx = Math.max(0, Math.min(Number(startIndex || 0), imgs.length - 1));

  const renderSlide = idx => {
    currentIdx = idx;
    mainImg.src = imgs[currentIdx] || FALLBACK_IMAGE;
    mainImg.alt = prod.name || "Product photo";
    thumbStrip.innerHTML = imgs.map((url, i) => `
      <img
        src="${escapeHTML(url)}"
        alt="Photo ${i + 1}"
        data-gallery-thumb="${i}"
        style="width:64px; height:64px; object-fit:cover; border-radius:8px; cursor:pointer; flex:0 0 auto; border:2px solid ${i === currentIdx ? "#f59e0b" : "rgba(255,255,255,0.16)"};"
      />
    `).join("");
  };

  renderSlide(currentIdx);
  thumbStrip.onclick = ev => {
    const t = ev.target;
    if (t instanceof HTMLElement && t.dataset.galleryThumb !== undefined) {
      renderSlide(Number(t.dataset.galleryThumb));
    }
  };

  modal.classList.remove("hidden");
}

const DEFAULT_CATEGORIES = [
  "Kurti",
  "Saree",
  "Lehenga",
  "Mens Wear",
  "Kids Wear",
  "Western",
  "Trending",
  "Customise"
];

function getProductSizesMap() {
  try {
    const raw = localStorage.getItem(PRODUCT_SIZES_OVERRIDE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function setProductSizes(productId, sizesStr) {
  if (!productId) return;
  try {
    const map = getProductSizesMap();
    const cleaned = String(sizesStr || "").trim();
    if (cleaned) {
      map[String(productId)] = cleaned;
    } else {
      delete map[String(productId)];
    }
    localStorage.setItem(PRODUCT_SIZES_OVERRIDE_KEY, JSON.stringify(map));
  } catch {}
}

function getEffectiveProductSizes(product) {
  const map = getProductSizesMap();
  const raw =
    (product?.id ? map[String(product.id)] : "") ||
    product?.sizes ||
    product?.available_sizes ||
    "S, M, L, XL, Free Size";
  const parts = String(raw)
    .split(",")
    .map(s => s.trim())
    .filter(Boolean);
  return parts.length ? parts : ["Free Size", "S", "M", "L", "XL"];
}

function getAdminProductUrls() {
  try {
    const raw = localStorage.getItem(ADMIN_PROD_URL_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function setAdminProductUrl(productId, url) {
  if (!productId) return;
  try {
    const map = getAdminProductUrls();
    const cleanUrl = String(url || "").trim();
    if (cleanUrl) {
      map[String(productId)] = cleanUrl;
    } else {
      delete map[String(productId)];
    }
    localStorage.setItem(ADMIN_PROD_URL_KEY, JSON.stringify(map));
  } catch {}
}

function getEffectiveAdminProductUrl(product) {
  const map = getAdminProductUrls();
  const localUrl = product?.id ? map[String(product.id)] : "";
  return String(
    localUrl ||
    product?.admin_product_url ||
    product?.source_url ||
    product?.affiliate_link ||
    product?.affiliate_url ||
    ""
  ).trim();
}

function getLifetimeOverrides() {
  try {
    const raw = localStorage.getItem(PRODUCT_LIFE_OVERRIDE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function setProductLifetimeOverride(productId, lifeType, lifeValue) {
  if (!productId) return;
  try {
    const map = getLifetimeOverrides();
    map[String(productId)] = {
      type: lifeType === "fixed" ? "fixed" : "percent",
      value: Math.max(0, Number(lifeValue ?? 0))
    };
    localStorage.setItem(PRODUCT_LIFE_OVERRIDE_KEY, JSON.stringify(map));
  } catch {}
}

function getEffectiveLifetimeCommission(product) {
  const overrides = getLifetimeOverrides();
  const ov = product?.id ? overrides[String(product.id)] : null;
  if (ov) {
    return {
      type: ov.type,
      value: Number(ov.value ?? 0)
    };
  }
  const dbVal = product?.lifetime_commission_value;
  if (dbVal !== undefined && dbVal !== null) {
    return {
      type: product?.lifetime_commission_type === "fixed" ? "fixed" : "percent",
      value: Math.max(0, Number(dbVal))
    };
  }
  if (product?.lifetime_enabled === false) {
    return { type: "percent", value: 0 };
  }
  return { type: "percent", value: LIFETIME_REPEAT_RATE };
}

const FALLBACK_IMAGE =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="450" viewBox="0 0 600 450">
      <rect width="600" height="450" fill="#222631"/>
      <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#9ca3af" font-family="sans-serif" font-size="24">HULLE</text>
    </svg>`
  );

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let products = [];
let categories = [];
let ordersData = [];
let creatorsData = [];
let commissionsData = [];
let activeTypeFilter = "all";
let activeCategoryFilter = "all";
let activeRole = "customer";
let editingProductId = null;
let selectedOrderProduct = null;
let isAdminLoggedIn = false;

function money(n) {
  return "₹" + Number(n || 0).toLocaleString("en-IN");
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

function showMsg(el, text, isError = false) {
  if (!el) return;
  el.textContent = text;
  el.classList.remove("hidden", "error", "success");
  el.classList.add(isError ? "error" : "success");
}

function normalizeHandle(raw) {
  return String(raw || "").trim().replace(/^@+/, "");
}

function buildReferralLink(handle) {
  const clean = normalizeHandle(handle);
  const url = new URL(window.location.href);
  url.search = "";
  url.hash = "";
  url.searchParams.set("ref", clean);
  return url.toString();
}

function getActiveRefCode() {
  try {
    return normalizeHandle(localStorage.getItem(REF_STORAGE_KEY) || "");
  } catch {
    return "";
  }
}

function captureReferralFromURL() {
  const params = new URLSearchParams(window.location.search);
  const refParam = normalizeHandle(params.get("ref") || "");
  if (refParam) {
    try {
      localStorage.setItem(REF_STORAGE_KEY, refParam);
    } catch {}
  }
  const activeRef = getActiveRefCode();
  const banner = document.getElementById("refBanner");
  const textEl = document.getElementById("activeRefText");
  if (banner && textEl && activeRef) {
    textEl.textContent = "@" + activeRef;
    banner.classList.remove("hidden");
  }
}

function getSavedCustomerAccount() {
  try {
    const raw = localStorage.getItem(CUSTOMER_ACCT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveCustomerAccountLocal(acct) {
  try {
    localStorage.setItem(CUSTOMER_ACCT_KEY, JSON.stringify(acct));
  } catch {}
}

function getLocalAccountsMap() {
  try {
    const raw = localStorage.getItem(CUSTOMER_CREDS_MAP_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveLocalAccountsMap(map) {
  try {
    localStorage.setItem(CUSTOMER_CREDS_MAP_KEY, JSON.stringify(map));
  } catch {}
}

function hashPasswordSimple(pw) {
  let h = 2166136261;
  const s = String(pw || "");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return "h_" + (h >>> 0).toString(16);
}

function switchAccountModalTab(mode) {
  const loginForm = document.getElementById("customerLoginForm");
  const signupForm = document.getElementById("customerAccountForm");
  const tabLogin = document.getElementById("acctTabLogin");
  const tabSignup = document.getElementById("acctTabSignup");
  const isSignup = mode === "signup";
  if (loginForm) {
    loginForm.classList.toggle("hidden", isSignup);
    loginForm.style.display = isSignup ? "none" : "flex";
  }
  if (signupForm) {
    signupForm.classList.toggle("hidden", !isSignup);
    signupForm.style.display = isSignup ? "flex" : "none";
  }
  tabLogin?.classList.toggle("active", !isSignup);
  tabSignup?.classList.toggle("active", isSignup);
}

async function resolveBoundRefAndOrderCount(customerPhone, incomingRef) {
  const cleanPhone = String(customerPhone || "").trim();
  const cleanIncomingRef = normalizeHandle(incomingRef || "");
  const savedAcct = getSavedCustomerAccount();

  let boundRef = cleanIncomingRef;
  if (!boundRef && savedAcct && String(savedAcct.phone || "").trim() === cleanPhone) {
    boundRef = normalizeHandle(savedAcct.bound_ref || "");
  }

  let priorOrderCount = 0;
  if (cleanPhone) {
    try {
      const { data: acctRow } = await supabaseClient
        .from("customer_accounts")
        .select("*")
        .eq("phone", cleanPhone)
        .maybeSingle();

      if (acctRow && !boundRef && acctRow.bound_ref) {
        boundRef = normalizeHandle(acctRow.bound_ref);
      }
    } catch {}

    try {
      const { data: prevOrders } = await supabaseClient
        .from("orders")
        .select("id, status, ref_code, influencer_handle")
        .eq("customer_phone", cleanPhone);

      if (Array.isArray(prevOrders)) {
        const nonCancelled = prevOrders.filter(
          o => String(o.status || "").toLowerCase() !== "cancelled"
        );
        priorOrderCount = nonCancelled.length;
        if (!boundRef) {
          const firstWithRef = prevOrders.find(
            o => normalizeHandle(o.ref_code || o.influencer_handle || "")
          );
          if (firstWithRef) {
            boundRef = normalizeHandle(firstWithRef.ref_code || firstWithRef.influencer_handle);
          }
        }
      }
    } catch {}
  }

  return { boundRef, priorOrderCount };
}

async function upsertCustomerAccountBinding(name, phone, boundRef) {
  const cleanName = String(name || "").trim();
  const cleanPhone = String(phone || "").trim();
  const cleanRef = normalizeHandle(boundRef || "");
  if (!cleanPhone) return;

  const existing = getSavedCustomerAccount();
  const finalRef =
    (existing && String(existing.phone || "").trim() === cleanPhone && normalizeHandle(existing.bound_ref || "")) ||
    cleanRef;

  const acctObj = {
    ...(existing || {}),
    name: cleanName || existing?.name || "Customer",
    phone: cleanPhone,
    bound_ref: finalRef || ""
  };
  saveCustomerAccountLocal(acctObj);

  try {
    const { data: existingDb } = await supabaseClient
      .from("customer_accounts")
      .select("id, bound_ref")
      .eq("phone", cleanPhone)
      .maybeSingle();

    if (existingDb) {
      const dbRef = normalizeHandle(existingDb.bound_ref || "") || finalRef || null;
      await supabaseClient
        .from("customer_accounts")
        .update({
          name: acctObj.name,
          bound_ref: dbRef
        })
        .eq("id", existingDb.id);
      acctObj.bound_ref = dbRef || "";
      saveCustomerAccountLocal(acctObj);
    } else if (cleanName || finalRef) {
      await supabaseClient
        .from("customer_accounts")
        .insert([{
          name: acctObj.name,
          phone: cleanPhone,
          bound_ref: finalRef || null
        }]);
    }
  } catch {}
}

function extractRefHandleFromInput(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  try {
    if (s.includes("ref=")) {
      const parsed = new URL(s.startsWith("http") ? s : "https://" + s);
      const qRef = parsed.searchParams.get("ref");
      if (qRef) return normalizeHandle(qRef);
    }
  } catch {}
  return normalizeHandle(s);
}

async function saveOrUpdateCustomerCredentials({ name, phone, username, password, boundRef }) {
  const cleanPhone = String(phone || "").trim();
  const cleanUser = String(username || "").trim().toLowerCase().replace(/^@+/, "");
  const cleanPass = String(password || "");
  const cleanRef = extractRefHandleFromInput(boundRef);
  const cleanName = String(name || cleanUser || "Customer").trim();

  if (!cleanUser || !cleanPass) {
    return { ok: false, message: "Username aur Password dono zaroori hain." };
  }
  if (!cleanPhone) {
    return { ok: false, message: "Mobile number zaroori hai." };
  }

  const passHash = hashPasswordSimple(cleanPass);
  const localMap = getLocalAccountsMap();

  const existingByPhone = Object.values(localMap).find(
    a => String(a.phone || "").trim() === cleanPhone && cleanPhone
  );
  if (existingByPhone && existingByPhone.username !== cleanUser) {
    return {
      ok: false,
      message: `Is mobile number (${cleanPhone}) se pehle se @${existingByPhone.username} account bana hai. Usi username se login karein.`
    };
  }

  let finalRef = cleanRef || normalizeHandle(existingByPhone?.bound_ref || "");
  let dbSynced = false;

  try {
    const { data: existingDb, error: selErr } = await supabaseClient
      .from("customer_accounts")
      .select("*")
      .eq("phone", cleanPhone)
      .maybeSingle();

    if (!selErr && existingDb) {
      if (existingDb.username && String(existingDb.username).toLowerCase() !== cleanUser) {
        return {
          ok: false,
          message: `Is mobile number (${cleanPhone}) par pehle se account linked hai. Purane username se login karein.`
        };
      }
      finalRef = cleanRef || normalizeHandle(existingDb.bound_ref || "") || finalRef;
      const { error: updErr } = await supabaseClient
        .from("customer_accounts")
        .update({
          name: cleanName || existingDb.name || cleanUser,
          username: cleanUser,
          password_hash: passHash,
          bound_ref: finalRef || null
        })
        .eq("id", existingDb.id);
      dbSynced = !updErr;
    } else if (!selErr) {
      const { error: insErr } = await supabaseClient
        .from("customer_accounts")
        .insert([{
          name: cleanName || cleanUser,
          phone: cleanPhone,
          username: cleanUser,
          password_hash: passHash,
          bound_ref: finalRef || null
        }]);
      dbSynced = !insErr;
    }
  } catch (err) {
    console.warn("customer_accounts sync fallback:", err);
  }

  if (finalRef) {
    try {
      localStorage.setItem(REF_STORAGE_KEY, finalRef);
    } catch {}
  }

  const acctObj = {
    name: cleanName || existingByPhone?.name || cleanUser,
    phone: cleanPhone,
    username: cleanUser,
    password_hash: passHash,
    bound_ref: finalRef || ""
  };

  localMap[cleanUser] = acctObj;
  saveLocalAccountsMap(localMap);
  saveCustomerAccountLocal(acctObj);
  return { ok: true, account: acctObj, dbSynced };
}

async function loginCustomerWithUsernamePassword(username, password) {
  const cleanUser = String(username || "").trim().toLowerCase().replace(/^@+/, "");
  const cleanPass = String(password || "");
  const passHash = hashPasswordSimple(cleanPass);

  let found = null;
  try {
    const { data: dbRow } = await supabaseClient
      .from("customer_accounts")
      .select("*")
      .ilike("username", cleanUser)
      .maybeSingle();

    if (dbRow) {
      const storedHash = dbRow.password_hash || (dbRow.password ? hashPasswordSimple(dbRow.password) : "");
      if (storedHash && storedHash !== passHash && dbRow.password !== cleanPass) {
        return { ok: false, message: "Galat password. Kripya dobara try karein." };
      }
      found = {
        name: dbRow.name || "Customer",
        phone: dbRow.phone || "",
        username: String(dbRow.username || cleanUser).toLowerCase(),
        password_hash: storedHash || passHash,
        bound_ref: normalizeHandle(dbRow.bound_ref || "")
      };
    }
  } catch {}

  if (!found) {
    const localMap = getLocalAccountsMap();
    const localRow = localMap[cleanUser];
    if (!localRow) {
      return { ok: false, message: "Is username se koi account nahi mila. 'Create / Link Account' tab se naya account banayein." };
    }
    if (localRow.password_hash !== passHash) {
      return { ok: false, message: "Galat password. Kripya dobara try karein." };
    }
    found = localRow;
  }

  saveCustomerAccountLocal(found);
  return { ok: true, account: found };
}

function calculateProductCommission(product, amount, quantity = 1, isRepeatOrder = false) {
  const mode = String(product?.payout_mode || "original_50_50");

  if (mode === "direct_link") {
    return { rate: 0, amount: 0, tier: "none" };
  }

  if (isRepeatOrder) {
    const lifeComm = getEffectiveLifetimeCommission(product);
    if (lifeComm.value <= 0) {
      return { rate: 0, amount: 0, tier: "lifetime_off" };
    }
    if (lifeComm.type === "fixed") {
      const totalFixed = Number((lifeComm.value * Math.max(1, Number(quantity || 1))).toFixed(2));
      return { rate: lifeComm.value, amount: totalFixed, tier: "lifetime_fixed" };
    }
    const repeatAmount = Number(((Number(amount || 0) * lifeComm.value) / 100).toFixed(2));
    return { rate: lifeComm.value, amount: repeatAmount, tier: "lifetime_pct" };
  }

  const cType = String(product?.commission_type || "percent");
  const cVal = Number(product?.commission_value ?? 10);
  if (cVal <= 0) {
    return { rate: 0, amount: 0, tier: "first_order" };
  }
  if (cType === "fixed") {
    const totalFixed = Number((cVal * Math.max(1, Number(quantity || 1))).toFixed(2));
    return { rate: cVal, amount: totalFixed, tier: "first_order_fixed" };
  }
  const calc = Number(((Number(amount || 0) * cVal) / 100).toFixed(2));
  return { rate: cVal, amount: calc, tier: "first_order_pct" };
}

function calculateParentCommission(product, amount, quantity = 1, hasParent = false) {
  if (!hasParent) {
    return { rate: 0, amount: 0, tier: "parent_none_store_kept" };
  }
  const mode = String(product?.payout_mode || "original_50_50");
  if (mode === "direct_link") {
    return { rate: 0, amount: 0, tier: "parent_none" };
  }
  const pType = String(product?.parent_commission_type || "percent");
  const pVal = Math.max(0, Number(product?.parent_commission_value ?? 0));
  if (pVal <= 0) {
    return { rate: 0, amount: 0, tier: "parent_zero" };
  }
  if (pType === "fixed") {
    const totalFixed = Number((pVal * Math.max(1, Number(quantity || 1))).toFixed(2));
    return { rate: pVal, amount: totalFixed, tier: "parent_fixed" };
  }
  const calc = Number(((Number(amount || 0) * pVal) / 100).toFixed(2));
  return { rate: pVal, amount: calc, tier: "parent_pct" };
}

async function getCreatorParentHandle(creatorHandle) {
  const clean = normalizeHandle(creatorHandle);
  if (!clean) return "";
  try {
    const { data } = await supabaseClient
      .from("creator_requests")
      .select("parent_handle")
      .ilike("handle", clean)
      .maybeSingle();
    return normalizeHandle(data?.parent_handle || "");
  } catch {
    return "";
  }
}

async function uploadImageToStorage(file) {
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
  const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
  const { error } = await supabaseClient.storage
    .from(STORAGE_BUCKET)
    .upload(fileName, file, { contentType: file.type || "image/jpeg" });
  if (error) throw new Error("Image upload failed: " + error.message);
  const { data } = supabaseClient.storage.from(STORAGE_BUCKET).getPublicUrl(fileName);
  return data.publicUrl;
}

function setActiveRole(role) {
  activeRole = role || "customer";
  document.body.dataset.role = activeRole;
  document.querySelectorAll("[data-role-view]").forEach(view => {
    view.classList.toggle("hidden", view.dataset.roleView !== activeRole);
  });
  document.getElementById("dockHomeBtn")?.classList.toggle("active", activeRole === "customer" && !isCategoryDrawerOpen());
}

function isCategoryDrawerOpen() {
  const panel = document.getElementById("categoryPanel");
  return Boolean(panel && !panel.classList.contains("hidden"));
}

function setCategoryDrawerOpen(open) {
  const panel = document.getElementById("categoryPanel");
  const catBtn = document.getElementById("dockCategoryBtn");
  const homeBtn = document.getElementById("dockHomeBtn");
  if (!panel) return;
  panel.classList.toggle("hidden", !open);
  catBtn?.classList.toggle("active", open);
  homeBtn?.classList.toggle("active", !open && activeRole === "customer");
}

function closeCornerMenu() {
  document.getElementById("cornerAccountMenu")?.classList.add("hidden");
}

async function fetchBanners() {
  const { data, error } = await supabaseClient
    .from("banners")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  if (error) return;

  const section = document.getElementById("bannersSection");
  const adminList = document.getElementById("adminBannerList");

  if (section) {
    if (!data || data.length === 0) {
      section.classList.add("hidden");
    } else {
      section.classList.remove("hidden");
      section.innerHTML = data.map(b => `
        <div class="banner-card" style="background-image: url('${escapeHTML(b.image_url || FALLBACK_IMAGE)}');">
          <div class="banner-overlay"></div>
          <div class="banner-content">
            <h3>${escapeHTML(b.title)}</h3>
            ${b.subtitle ? `<p style="margin: 4px 0 8px;">${escapeHTML(b.subtitle)}</p>` : ""}
            ${b.target_url ? `<a href="${escapeHTML(b.target_url)}" target="_blank" rel="noopener noreferrer" class="btn btn-small btn-primary">Explore</a>` : ""}
          </div>
        </div>
      `).join("");
    }
  }

  if (adminList) {
    adminList.innerHTML = (data || []).map(b => `
      <div class="list-item-box">
        <span><strong>${escapeHTML(b.title)}</strong></span>
        <button type="button" class="del-btn" data-delete-banner="${escapeHTML(b.id)}">Delete</button>
      </div>
    `).join("") || `<p class="muted">No banners added.</p>`;
  }
}

async function deleteBanner(id) {
  const { error } = await supabaseClient.from("banners").delete().eq("id", id);
  if (!error) fetchBanners();
}

function getMergedCategoriesList() {
  const merged = [];
  const seen = new Set();

  DEFAULT_CATEGORIES.forEach((name, idx) => {
    const key = name.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      merged.push({ id: `default-${idx}`, name, isDefault: true });
    }
  });

  (categories || []).forEach(c => {
    const name = String(c.name || "").trim();
    if (!name) return;
    const key = name.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      merged.push({ id: c.id, name, isDefault: false });
    }
  });

  return merged;
}

async function fetchCategories() {
  const { data, error } = await supabaseClient
    .from("categories")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  if (!error) {
    categories = data || [];
  }

  const allCats = getMergedCategoriesList();
  const catFiltersEl = document.getElementById("categoryFilters");
  const selectEl = document.getElementById("productCategorySelect");
  const adminListEl = document.getElementById("adminCategoryList");
  const hintEl = document.getElementById("selectedCategoryHint");

  if (hintEl) {
    hintEl.textContent = activeCategoryFilter === "all"
      ? "Showing: All Categories"
      : `Category: ${activeCategoryFilter}`;
  }

  if (catFiltersEl) {
    catFiltersEl.innerHTML = `
      <button type="button" class="hulle-cat-chip ${activeCategoryFilter === "all" ? "active" : ""}" data-cat="all">All</button>
      ${allCats.map(c => `
        <button type="button" class="hulle-cat-chip ${activeCategoryFilter.toLowerCase() === c.name.toLowerCase() ? "active" : ""}" data-cat="${escapeHTML(c.name)}">${escapeHTML(c.name)}</button>
      `).join("")}
    `;
    catFiltersEl.querySelectorAll(".hulle-cat-chip").forEach(btn => {
      btn.addEventListener("click", () => {
        activeCategoryFilter = btn.dataset.cat || "all";
        if (hintEl) {
          hintEl.textContent = activeCategoryFilter === "all"
            ? "Showing: All Categories"
            : `Category: ${activeCategoryFilter}`;
        }
        catFiltersEl.querySelectorAll(".hulle-cat-chip").forEach(b => {
          b.classList.toggle("active", b.dataset.cat === activeCategoryFilter);
        });
        renderProducts();
      });
    });
  }

  if (selectEl) {
    const prevVal = selectEl.value;
    selectEl.innerHTML = `<option value="">Select Category...</option>` +
      allCats.map(c => `<option value="${escapeHTML(c.name)}">${escapeHTML(c.name)}</option>`).join("");
    if (prevVal) setSelectValueCaseInsensitive(selectEl, prevVal);
  }

  if (adminListEl) {
    adminListEl.innerHTML = allCats.map(c => `
      <div class="list-item-box">
        <span>${escapeHTML(c.name)} ${c.isDefault ? `<span class="muted" style="font-size:0.78rem;">(Preset)</span>` : ""}</span>
        ${c.isDefault
          ? `<span class="muted" style="font-size:0.78rem;">Default</span>`
          : `<button type="button" class="del-btn" data-delete-category="${escapeHTML(c.id)}">Remove</button>`}
      </div>
    `).join("") || `<p class="muted">No categories found.</p>`;
  }
}

async function deleteCategory(id) {
  const { error } = await supabaseClient.from("categories").delete().eq("id", id);
  if (!error) fetchCategories();
}

async function fetchProducts() {
  const { data, error } = await supabaseClient
    .from("products")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) return;
  products = data || [];
  renderProducts();
  renderAdminProducts();
}

function renderProducts() {
  const grid = document.getElementById("products");
  const empty = document.getElementById("emptyState");
  if (!grid || !empty) return;

  const list = products.filter(p => {
    const prodType = String(p.product_type || p.type || "").toLowerCase();
    const isCust = isCustomiseProduct(p);
    const filterKey = activeTypeFilter.toLowerCase();
    const typeMatch =
      filterKey === "all" ||
      (filterKey === "customise" ? isCust : prodType === filterKey);

    const catMatch =
      activeCategoryFilter === "all" ||
      String(p.category || "").toLowerCase() === activeCategoryFilter.toLowerCase();

    return typeMatch && catMatch;
  });

  applyProductGridCols(activeGridCols);
  grid.innerHTML = "";
  empty.classList.toggle("hidden", list.length > 0);

  list.forEach(p => {
    const prodType = String(p.product_type || p.type || "original").toLowerCase();
    const payoutMode = String(p.payout_mode || (prodType === "original" ? "original_50_50" : "split_commission"));
    const isDirectExternal = payoutMode === "direct_link";
    const isOriginal = prodType === "original";
    const isCustomise = isCustomiseProduct(p);
    const sizeList = getEffectiveProductSizes(p);

    const prodImgs = getEffectiveProductImages(p);
    const card = document.createElement("article");
    card.className = "product-card";
    const safeName = escapeHTML(p.name);
    const safeCategory = escapeHTML(p.category || "");
    const safeDesc = escapeHTML(p.description || "");
    const safeImg = escapeHTML(prodImgs[0] || p.image_url || FALLBACK_IMAGE);
    const affUrl = p.affiliate_link || p.affiliate_url || INSTAGRAM_URL;

    const badgeText = isCustomise
      ? "Customise"
      : isOriginal
        ? "HULLE Original"
        : isDirectExternal
          ? "Partner Pick"
          : "Creator Pick";

    const actionHtml = isDirectExternal
      ? `<a href="${escapeHTML(affUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary">Partner Pick</a>`
      : `<button type="button" class="btn btn-primary" data-open-order="${escapeHTML(p.id)}">Order Now</button>`;

    const adminEditBtn = isAdminLoggedIn
      ? `<button type="button" class="quick-edit-btn" data-quick-comm-btn="${escapeHTML(p.id)}" title="Edit Product Commission">Edit Comm.</button>`
      : "";

    const multiBadge = prodImgs.length > 1
      ? `<button type="button" class="btn btn-small" data-open-gallery="${escapeHTML(p.id)}" style="position:absolute; top:10px; right:10px; background:rgba(15,17,21,0.82); color:#fff; border:1px solid rgba(255,255,255,0.2);">+${prodImgs.length - 1} Photos</button>`
      : "";

    card.dataset.openDetail = String(p.id);
    card.innerHTML = `
      <div style="position:relative;" data-open-detail="${escapeHTML(p.id)}">
        <img src="${safeImg}" alt="${safeName}" loading="lazy" />
        ${multiBadge}
      </div>
      <div class="product-body" data-open-detail="${escapeHTML(p.id)}">
        <div class="product-meta">
          <span class="tag ${isOriginal ? "original" : "affiliate"}">${badgeText}</span>
          ${adminEditBtn}
        </div>
        <h3 class="product-title">${safeName}</h3>
        <div class="muted product-meta-line">${safeCategory ? `${safeCategory} &bull; ` : ""}Sizes: ${escapeHTML(sizeList.join(", "))}</div>
        <p class="product-desc">${safeDesc}</p>
        <div class="product-footer">
          <span class="price">${money(p.price)}</span>
          ${actionHtml}
        </div>
      </div>
    `;
    grid.appendChild(card);
  });
}

function openCustomerOrderModal(productId) {
  const prod = products.find(item => String(item.id) === String(productId));
  if (!prod) return;
  selectedOrderProduct = prod;

  const modal = document.getElementById("customerOrderModal");
  const form = document.getElementById("customerOrderForm");
  const summary = document.getElementById("orderProductSummary");
  const totalEl = document.getElementById("customerOrderTotal");
  const msgEl = document.getElementById("customerOrderMessage");
  const receiptEl = document.getElementById("customerOrderReceipt");
  const sizeSelect = document.getElementById("orderSizeSelect");

  if (!modal || !form) return;
  form.reset();
  msgEl?.classList.add("hidden");
  receiptEl?.classList.add("hidden");

  if (sizeSelect) {
    const sizes = getEffectiveProductSizes(prod);
    sizeSelect.innerHTML = sizes
      .map(sz => `<option value="${escapeHTML(sz)}">${escapeHTML(sz)}</option>`)
      .join("");
  }

  form.querySelector('input[name="product_id"]').value = prod.id;
  const qtyInput = form.querySelector('input[name="quantity"]');
  qtyInput.value = "1";

  const savedAcct = getSavedCustomerAccount();
  if (savedAcct) {
    const nameInp = form.querySelector('input[name="customer_name"]');
    const phoneInp = form.querySelector('input[name="customer_phone"]');
    if (nameInp && !nameInp.value) nameInp.value = savedAcct.name || "";
    if (phoneInp && !phoneInp.value) phoneInp.value = savedAcct.phone || "";
  }
  const refInput = form.querySelector('input[name="ref_code"]');
  refInput.value = normalizeHandle(savedAcct?.bound_ref || getActiveRefCode());

  if (summary) {
    summary.innerHTML = `
      <div>
        <strong>${escapeHTML(prod.name)}</strong>
        <div class="muted">${escapeHTML(prod.category || "")}</div>
      </div>
      <strong>${money(prod.price)}</strong>
    `;
  }
  if (totalEl) totalEl.textContent = money(prod.price);
  modal.classList.remove("hidden");
}

function renderAdminProducts() {
  const adminProdList = document.getElementById("adminProductList");
  if (!adminProdList) return;

  adminProdList.innerHTML = products.map(p => {
    const prodType = String(p.product_type || p.type || "original");
    const payoutMode = String(p.payout_mode || "original_50_50");
    const cType = String(p.commission_type || "percent");
    const cVal = Number(p.commission_value ?? 10);
    const lifeComm = getEffectiveLifetimeCommission(p);
    const sizesStr = getEffectiveProductSizes(p).join(", ");
    const lifeText = lifeComm.value <= 0
      ? "OFF"
      : lifeComm.type === "fixed"
        ? `Fixed ${money(lifeComm.value)} / unit`
        : `${lifeComm.value}% Lifetime`;
    const commLabel = payoutMode === "direct_link"
      ? "Direct Link (No Split)"
      : cType === "fixed"
        ? `1st Order Fixed ${money(cVal)} / unit &bull; Lifetime: ${lifeText}`
        : `1st Order ${cVal}% &bull; Lifetime: ${lifeText}`;

    return `
      <div class="list-item-box" style="gap: 8px; flex-wrap: wrap;">
        <div>
          <strong>${escapeHTML(p.name)}</strong> &bull; <span>${money(p.price)}</span>
          <div class="muted" style="font-size: 0.85rem;">
            ${escapeHTML(prodType)} &bull; ${escapeHTML(p.category || "")} &bull; Sizes: <strong>${escapeHTML(sizesStr)}</strong> &bull; <strong>${escapeHTML(commLabel)}</strong>
          </div>
          ${(() => {
            const adminUrl = getEffectiveAdminProductUrl(p);
            return adminUrl
              ? `<div style="margin-top: 6px;"><a href="${escapeHTML(adminUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-small btn-primary">Open Source / Order Link</a> <span class="muted" style="font-size: 0.78rem; word-break: break-all;">${escapeHTML(adminUrl)}</span></div>`
              : `<div class="muted" style="font-size: 0.78rem; margin-top: 4px;">No Admin Product Link set</div>`;
          })()}
        </div>
        <div style="display: flex; gap: 6px;">
          <button type="button" class="btn btn-small" data-edit-product="${escapeHTML(p.id)}">Edit</button>
          <button type="button" class="del-btn" data-delete-product="${escapeHTML(p.id)}">Delete</button>
        </div>
      </div>
    `;
  }).join("") || `<p class="muted">No products added yet.</p>`;
}

function setSelectValueCaseInsensitive(selectEl, val) {
  if (!selectEl) return;
  const target = String(val || "").trim().toLowerCase();
  const matchedOption = Array.from(selectEl.options).find(
    opt => opt.value.trim().toLowerCase() === target
  );
  selectEl.value = matchedOption ? matchedOption.value : (val || "");
}

async function startEditProduct(id) {
  const prod = products.find(item => String(item.id) === String(id));
  if (!prod) return;

  editingProductId = prod.id;
  const form = document.getElementById("productForm");
  if (!form) return;

  const typeField = form.querySelector('select[name="type"]');
  const modeField = form.querySelector('select[name="payout_mode"]');
  const nameField = form.querySelector('input[name="name"]');
  const priceField = form.querySelector('input[name="price"]');
  const sizesField = form.querySelector('input[name="sizes"]');
  const commTypeField = form.querySelector('select[name="commission_type"]');
  const commValField = form.querySelector('input[name="commission_value"]');
  const lifeTypeField = form.querySelector('select[name="lifetime_commission_type"]');
  const lifeValField = form.querySelector('input[name="lifetime_commission_value"]');
  const catField = form.querySelector('select[name="category"], input[name="category"]');
  const descField = form.querySelector('textarea[name="description"], input[name="description"]');
  const linkField = form.querySelector('input[name="link"]');

  const pType = String(prod.product_type || prod.type || "original");
  const pMode = String(prod.payout_mode || (pType === "original" ? "original_50_50" : "split_commission"));

  if (typeField) typeField.value = pType;
  if (modeField) modeField.value = pMode;
  if (nameField) nameField.value = prod.name || "";
  if (priceField) priceField.value = prod.price ?? "";
  if (sizesField) sizesField.value = getEffectiveProductSizes(prod).join(", ");
  const lifeComm = getEffectiveLifetimeCommission(prod);
  if (commTypeField) commTypeField.value = prod.commission_type || "percent";
  if (commValField) commValField.value = prod.commission_value ?? 50;
  const pCommTypeField = form.querySelector('select[name="parent_commission_type"]');
  const pCommValField = form.querySelector('input[name="parent_commission_value"]');
  if (pCommTypeField) pCommTypeField.value = prod.parent_commission_type || "percent";
  if (pCommValField) pCommValField.value = prod.parent_commission_value ?? 0;
  if (lifeTypeField) lifeTypeField.value = lifeComm.type;
  if (lifeValField) lifeValField.value = lifeComm.value;
  if (catField) {
    if (catField.tagName === "SELECT") {
      setSelectValueCaseInsensitive(catField, prod.category);
    } else {
      catField.value = prod.category || "";
    }
  }
  if (descField) descField.value = prod.description || "";
  if (linkField) linkField.value = getEffectiveAdminProductUrl(prod);
  const custLinkField = form.querySelector('input[name="customise_link"]');
  if (custLinkField) {
    const existingCust = getProductCustomiseLinks()[String(prod.id)] || prod.customise_link || "";
    custLinkField.value = existingCust;
    const custWrap = form.querySelector('#hulleCustomiseLinkWrap');
    if (custWrap) {
      const isCust = isCustomiseProduct(prod);
      custWrap.style.display = isCust ? "block" : "none";
    }
  }

  const submitBtn = form.querySelector('button[type="submit"]');
  if (submitBtn) submitBtn.textContent = "Update Product";
}

async function deleteProduct(id) {
  const { error } = await supabaseClient.from("products").delete().eq("id", id);
  if (error) return;
  if (String(editingProductId) === String(id)) {
    editingProductId = null;
    document.getElementById("productForm")?.reset();
  }
  fetchProducts();
}

async function fetchCreators() {
  const listEl = document.getElementById("creatorList");
  const { data, error } = await supabaseClient
    .from("creator_requests")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    if (listEl) listEl.innerHTML = `<p class="muted">Error: ${escapeHTML(error.message)}</p>`;
    return;
  }

  creatorsData = data || [];
  if (!listEl) return;

  listEl.innerHTML = creatorsData.map(c => {
    const statusVal = String(c.status || "pending");
    const cleanHandle = normalizeHandle(c.handle);
    const refLink = buildReferralLink(cleanHandle);
    const parentHandle = normalizeHandle(c.parent_handle || "");

    const cOrders = ordersData.filter(o =>
      normalizeHandle(o.influencer_handle || o.ref_code || "").toLowerCase() === cleanHandle.toLowerCase()
    );
    const confirmedOrActiveOrders = cOrders.filter(o => {
      const st = String(o.status || "").toLowerCase();
      return st !== "cancelled" && st !== "pending";
    });
    const cComms = commissionsData.filter(cm =>
      normalizeHandle(cm.influencer_handle || cm.ref_code || "").toLowerCase() === cleanHandle.toLowerCase()
    );
    const earnedAmt = cComms
      .filter(cm => String(cm.payout_status || "").toLowerCase() !== "cancelled")
      .reduce((sum, cm) => sum + Number(cm.commission_amount || 0), 0);
    const paidAmt = cComms
      .filter(cm => String(cm.payout_status || "").toLowerCase() === "paid")
      .reduce((sum, cm) => sum + Number(cm.commission_amount || 0), 0);
    const pendingAmt = Math.max(0, earnedAmt - paidAmt);

    return `
      <div class="list-item-box creator-clickable" style="flex-direction: column; align-items: flex-start; gap: 6px;" data-open-creator="${escapeHTML(cleanHandle)}">
        <div style="width: 100%; display: flex; justify-content: space-between; align-items: center;">
          <strong>${escapeHTML(c.name)} (@${escapeHTML(cleanHandle)})</strong>
          <span class="tag original">${escapeHTML(statusVal)}</span>
        </div>
        <div class="muted" style="font-size: 0.85rem;">
          Phone: ${escapeHTML(c.phone)}
          ${parentHandle ? `&bull; Parent: <strong>@${escapeHTML(parentHandle)}</strong>` : `&bull; Parent: <span>None (Store Keeps Override)</span>`} &bull;
          Confirmed/Active Orders: <strong>${confirmedOrActiveOrders.length}</strong> &bull;
          Earned: <strong>${money(earnedAmt)}</strong> &bull;
          Paid: <strong>${money(paidAmt)}</strong> &bull;
          Pending: <strong>${money(pendingAmt)}</strong>
        </div>
        <div class="muted" style="font-size: 0.78rem; color: var(--accent);">Tap card for full order &amp; payout details</div>
        <div class="ref-link-box" data-stop-bubble="true">
          <input type="text" value="${escapeHTML(refLink)}" readonly />
          <button type="button" class="btn btn-small btn-primary" data-copy-ref="${escapeHTML(refLink)}">Copy Link</button>
        </div>
        <div style="display: flex; gap: 6px; flex-wrap: wrap; margin-top: 4px;" data-stop-bubble="true">
          <button type="button" class="btn btn-small" data-creator-status="${escapeHTML(c.id)}" data-status="approved">Approve</button>
          <button type="button" class="btn btn-small" data-creator-status="${escapeHTML(c.id)}" data-status="rejected">Reject</button>
          <button type="button" class="del-btn" data-delete-creator="${escapeHTML(c.id)}">Delete</button>
        </div>
      </div>
    `;
  }).join("") || `<p class="muted">No creators registered yet.</p>`;
}

async function updateCreatorStatus(id, status) {
  const { error } = await supabaseClient
    .from("creator_requests")
    .update({ status })
    .eq("id", id);
  if (error) {
    alert("Status update failed: " + error.message);
    return;
  }
  await fetchCreators();
}

async function deleteCreator(id) {
  const { error } = await supabaseClient.from("creator_requests").delete().eq("id", id);
  if (error) {
    alert("Delete failed: " + error.message);
    return;
  }
  await fetchCreators();
}

function renderCustomersSummary() {
  const custEl = document.getElementById("adminCustomerList");
  if (!custEl) return;

  const map = new Map();
  ordersData.forEach(o => {
    const key = (o.customer_phone || o.customer_name || "").trim();
    if (!key) return;
    const isCancelled = String(o.status || "").toLowerCase() === "cancelled";
    const prev = map.get(key) || {
      name: o.customer_name || "Customer",
      phone: o.customer_phone || "-",
      orderCount: 0,
      totalSpent: 0
    };
    prev.orderCount += 1;
    if (!isCancelled) prev.totalSpent += Number(o.amount || 0);
    map.set(key, prev);
  });

  const customers = Array.from(map.values());
  custEl.innerHTML = customers.map(cu => `
    <div class="list-item-box" style="flex-direction: column; align-items: flex-start;">
      <div style="width: 100%; display: flex; justify-content: space-between;">
        <strong>${escapeHTML(cu.name)}</strong>
        <span>${money(cu.totalSpent)}</span>
      </div>
      <div class="muted" style="font-size: 0.85rem;">${escapeHTML(cu.phone)} &bull; Orders: ${cu.orderCount}</div>
    </div>
  `).join("") || `<p class="muted">No customer records found yet.</p>`;
}

async function fetchCommissions() {
  const commEl = document.getElementById("adminCommissionList");
  const activeCommEl = document.getElementById("activeCommissionText");
  const { data, error } = await supabaseClient
    .from("commissions")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) return;

  commissionsData = data || [];
  const activeTotal = commissionsData
    .filter(c => String(c.payout_status || "").toLowerCase() !== "cancelled")
    .reduce((sum, c) => sum + Number(c.commission_amount || 0), 0);
  if (activeCommEl) activeCommEl.textContent = money(activeTotal);

  if (!commEl) return;

  commEl.innerHTML = commissionsData.map(cm => {
    const pStatus = String(cm.payout_status || "unpaid").toLowerCase();
    const isCancelled = pStatus === "cancelled";
    const isPaid = pStatus === "paid";

    return `
      <div class="list-item-box" style="gap: 8px; flex-wrap: wrap;">
        <div>
          <strong>@${escapeHTML(normalizeHandle(cm.influencer_handle || cm.ref_code || "Creator"))}</strong>
          &bull; <span>${money(cm.commission_amount)}</span>
          <div class="muted" style="font-size: 0.85rem;">
            Rate/Base: ${escapeHTML(cm.commission_rate ?? 0)} &bull;
            Status: <span class="tag ${isCancelled ? "cancelled" : isPaid ? "paid" : ""}">${escapeHTML(pStatus)}</span>
          </div>
        </div>
        ${isCancelled
          ? `<span class="muted">Order Cancelled (Commission Cut)</span>`
          : `<button type="button" class="btn btn-small btn-primary" data-toggle-payout="${escapeHTML(cm.id)}" data-next-payout="${isPaid ? "unpaid" : "paid"}">
              Mark ${isPaid ? "Unpaid" : "Paid"}
            </button>`
        }
      </div>
    `;
  }).join("") || `<p class="muted">No commission entries yet.</p>`;
}

async function updateCommissionPayout(id, payoutStatus) {
  const { error } = await supabaseClient
    .from("commissions")
    .update({ payout_status: payoutStatus })
    .eq("id", id);
  if (!error) fetchCommissions();
}

function getCommissionHoldInfo(cm, linkedOrder) {
  const pStatus = String(cm?.payout_status || "unpaid").toLowerCase();
  const orderStatus = String(linkedOrder?.status || "").toLowerCase();
  if (pStatus === "cancelled" || orderStatus === "cancelled") {
    return {
      bucket: "cancelled",
      label: "Cancelled / Cut (₹0)",
      tagClass: "cancelled",
      detail: "Order cancel/return ho gaya — commission automatic ₹0 kar diya gaya."
    };
  }
  if (pStatus === "paid") {
    return {
      bucket: "confirmed",
      label: "Paid",
      tagClass: "paid",
      detail: "Payout complete ho chuka hai."
    };
  }
  if (orderStatus === "delivered") {
    const baseTimeRaw = linkedOrder?.delivered_at || linkedOrder?.updated_at || linkedOrder?.created_at || cm?.created_at;
    const baseMs = baseTimeRaw ? new Date(baseTimeRaw).getTime() : NaN;
    const fiveDaysMs = 5 * 24 * 60 * 60 * 1000;
    if (!Number.isNaN(baseMs)) {
      const elapsedMs = Date.now() - baseMs;
      if (elapsedMs < fiveDaysMs) {
        const remainingDays = Math.max(1, Math.ceil((fiveDaysMs - elapsedMs) / (24 * 60 * 60 * 1000)));
        return {
          bucket: "hold_5d",
          label: `5-Din Wait (${remainingDays}d baaki)`,
          tagClass: "",
          detail: `Order delivered hai — return/cancel window ke liye 5 din wait karein (${remainingDays} din baaki).`
        };
      }
    }
    return {
      bucket: "confirmed",
      label: "Confirmed (5 Din Poore)",
      tagClass: "delivered",
      detail: "5 din return window poora — commission payout ke liye confirm hai."
    };
  }
  return {
    bucket: "pre_delivery",
    label: orderStatus ? `In Progress (${orderStatus})` : "Pending Delivery",
    tagClass: "",
    detail: "Order abhi delivery process mein hai (cancel/return possible)."
  };
}

async function cancelOrderAndCommission(orderId) {
  const { error: orderErr } = await supabaseClient
    .from("orders")
    .update({ status: "cancelled" })
    .eq("id", orderId);

  if (orderErr) throw new Error(orderErr.message);

  await supabaseClient
    .from("commissions")
    .update({
      commission_amount: 0,
      payout_status: "cancelled"
    })
    .eq("order_id", orderId);
}

async function updateOrderStatus(id, status) {
  return confirmOrderStatusDirect(id, status);
}

async function fetchOrdersAndReports() {
  const listEl = document.getElementById("adminOrderList");
  const totalSalesEl = document.getElementById("totalSalesText");
  const totalOrdersEl = document.getElementById("totalOrdersText");
  const cancelledOrdersEl = document.getElementById("cancelledOrdersText");

  const { data, error } = await supabaseClient
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) return;
  ordersData = data || [];

  const activeOrders = ordersData.filter(o => String(o.status || "").toLowerCase() !== "cancelled");
  const cancelledCount = ordersData.length - activeOrders.length;
  const totalRevenue = activeOrders.reduce((sum, o) => sum + Number(o.amount || 0), 0);

  if (totalSalesEl) totalSalesEl.textContent = money(totalRevenue);
  if (totalOrdersEl) totalOrdersEl.textContent = activeOrders.length;
  if (cancelledOrdersEl) cancelledOrdersEl.textContent = cancelledCount;

  renderCustomersSummary();

  if (listEl) {
    listEl.innerHTML = ordersData.map(o => {
      const currStatus = String(o.status || "pending").toLowerCase();
      const refHandle = normalizeHandle(o.influencer_handle || o.ref_code || "");
      return `
        <div class="list-item-box" style="flex-direction: column; align-items: flex-start; gap: 6px;">
          <div style="width: 100%; display: flex; justify-content: space-between;">
            <strong>${escapeHTML(o.order_number || "ORDER")} - ${escapeHTML(o.customer_name)}</strong>
            <span>${money(o.amount)}</span>
          </div>
          ${(() => {
            const cleanOrderProdName = String(o.product_name || "")
              .replace(/\s*\([^)]*\)\s*$/, "")
              .trim()
              .toLowerCase();
            const matchedProd = products.find(pr => String(pr.id) === String(o.product_id || "")) ||
              products.find(pr => String(pr.name || "").trim().toLowerCase() === cleanOrderProdName) ||
              products.find(pr => String(pr.name || "").trim().toLowerCase() === String(o.product_name || "").trim().toLowerCase());
            const orderCat = String(o.category || o.product_category || matchedProd?.category || "").trim();
            const rawOrderType = String(
              o.product_type ||
              o.type ||
              matchedProd?.product_type ||
              matchedProd?.type ||
              "original"
            ).trim().toLowerCase();
            const orderTypeLabel = rawOrderType === "affiliate"
              ? "Affiliate"
              : rawOrderType === "customise" || rawOrderType === "customize"
                ? "Customise"
                : "Original";
            const orderTypeTagClass = rawOrderType === "affiliate" ? "affiliate" : "original";
            const prodLine = o.product_name
              ? `<div style="font-size: 0.88rem;">Product: <strong>${escapeHTML(o.product_name)}</strong> &bull; Type: <span class="tag ${orderTypeTagClass}">${escapeHTML(orderTypeLabel)}</span>${orderCat ? ` &bull; Category: <span class="tag">${escapeHTML(orderCat)}</span>` : ""}${o.size && !String(o.product_name).includes(`(${o.size})`) ? ` &bull; Size: <strong>${escapeHTML(o.size)}</strong>` : ""} (Qty: ${escapeHTML(o.quantity || 1)})</div>`
              : `<div style="font-size: 0.88rem;">Type: <span class="tag ${orderTypeTagClass}">${escapeHTML(orderTypeLabel)}</span>${orderCat ? ` &bull; Category: <span class="tag">${escapeHTML(orderCat)}</span>` : ""}</div>`;
            return prodLine;
          })()}
          ${(() => {
            const cleanOrderProdName = String(o.product_name || "")
              .replace(/\s*\([^)]*\)\s*$/, "")
              .trim()
              .toLowerCase();
            const matchedProd = products.find(pr => String(pr.id) === String(o.product_id || "")) ||
              products.find(pr => String(pr.name || "").trim().toLowerCase() === cleanOrderProdName) ||
              products.find(pr => String(pr.name || "").trim().toLowerCase() === String(o.product_name || "").trim().toLowerCase());
            const srcLink = String(
              o.product_link ||
              o.source_url ||
              o.affiliate_link ||
              (matchedProd ? getEffectiveAdminProductUrl(matchedProd) : "")
            ).trim();
            return srcLink
              ? `<div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;"><a href="${escapeHTML(srcLink)}" target="_blank" rel="noopener noreferrer" class="btn btn-small btn-primary">Open Product Link</a><button type="button" class="btn btn-small" data-copy-ref="${escapeHTML(srcLink)}">Copy Link</button></div>`
              : `<div class="muted" style="font-size:0.78rem;">Product link not set (Products tab mein Edit karke link daalein)</div>`;
          })()}
          <div class="muted" style="font-size: 0.85rem;">
            Phone: ${escapeHTML(o.customer_phone || "")}
            ${o.customer_address ? ` &bull; Addr: ${escapeHTML(o.customer_address)}` : ""}
          </div>
          <div class="muted" style="font-size: 0.85rem;">
            Status: <span class="tag ${currStatus === "cancelled" ? "cancelled" : currStatus === "delivered" ? "delivered" : ""}">${escapeHTML(currStatus)}</span>
            ${refHandle ? ` &bull; Creator: <strong>@${escapeHTML(refHandle)}</strong>` : ""}
          </div>
          <div style="display: flex; gap: 6px; flex-wrap: wrap; margin-top: 6px; position: relative; z-index: 2;">
            <button type="button" class="btn btn-small btn-primary" data-order-status="${escapeHTML(o.id)}" data-status="confirmed">Confirm</button>
            <button type="button" class="btn btn-small" data-order-status="${escapeHTML(o.id)}" data-status="shipped">Shipped</button>
            <button type="button" class="btn btn-small" data-order-status="${escapeHTML(o.id)}" data-status="delivered">Delivered</button>
            <button type="button" class="del-btn" data-order-status="${escapeHTML(o.id)}" data-status="cancelled">Cancel Order</button>
          </div>
        </div>
      `;
    }).join("") || `<p class="muted">No orders recorded yet.</p>`;

    listEl.querySelectorAll("[data-order-status]").forEach(btn => {
      btn.addEventListener("click", async ev => {
        ev.preventDefault();
        ev.stopPropagation();
        const el = ev.currentTarget;
        if (!(el instanceof HTMLElement)) return;
        await confirmOrderStatusDirect(el.dataset.orderStatus, el.dataset.status || "confirmed");
      });
    });
  }
}

async function openCreatorDetailModal(rawHandle) {
  const handle = normalizeHandle(rawHandle);
  if (!handle) return;

  const modal = document.getElementById("creatorDetailModal");
  const titleEl = document.getElementById("creatorDetailTitle");
  const bodyEl = document.getElementById("creatorDetailBody");
  if (!modal || !titleEl || !bodyEl) return;

  const creatorInfo = creatorsData.find(c =>
    normalizeHandle(c.handle).toLowerCase() === handle.toLowerCase()
  );
  const refLink = buildReferralLink(handle);

  const [{ data: freshOrders }, { data: freshComms }] = await Promise.all([
    supabaseClient.from("orders").select("*").order("created_at", { ascending: false }),
    supabaseClient.from("commissions").select("*").order("created_at", { ascending: false })
  ]);

  const allOrders = freshOrders || ordersData || [];
  const allComms = freshComms || commissionsData || [];

  const cOrders = allOrders.filter(o =>
    normalizeHandle(o.influencer_handle || o.ref_code || "").toLowerCase() === handle.toLowerCase()
  );
  const cComms = allComms.filter(cm =>
    normalizeHandle(cm.influencer_handle || cm.ref_code || "").toLowerCase() === handle.toLowerCase()
  );

  const confirmedCount = cOrders.filter(o => {
    const st = String(o.status || "").toLowerCase();
    return st === "confirmed" || st === "shipped" || st === "delivered";
  }).length;
  const deliveredCount = cOrders.filter(o => String(o.status || "").toLowerCase() === "delivered").length;
  const cancelledCount = cOrders.filter(o => String(o.status || "").toLowerCase() === "cancelled").length;

  const enrichedComms = cComms.map(cm => {
    const linkedOrder = allOrders.find(o => String(o.id) === String(cm.order_id || ""));
    const hold = getCommissionHoldInfo(cm, linkedOrder);
    const effectiveAmt = hold.bucket === "cancelled" ? 0 : Number(cm.commission_amount || 0);
    return { cm, linkedOrder, hold, effectiveAmt };
  });

  const totalEarned = enrichedComms
    .filter(item => item.hold.bucket !== "cancelled")
    .reduce((sum, item) => sum + item.effectiveAmt, 0);
  const confirmedCommAmt = enrichedComms
    .filter(item => item.hold.bucket === "confirmed")
    .reduce((sum, item) => sum + item.effectiveAmt, 0);
  const hold5dCommAmt = enrichedComms
    .filter(item => item.hold.bucket === "hold_5d")
    .reduce((sum, item) => sum + item.effectiveAmt, 0);
  const totalPaid = enrichedComms
    .filter(item => String(item.cm.payout_status || "").toLowerCase() === "paid")
    .reduce((sum, item) => sum + item.effectiveAmt, 0);
  const totalUnpaid = Math.max(0, totalEarned - totalPaid);

  titleEl.textContent = creatorInfo
    ? `${creatorInfo.name} (@${handle})`
    : `Creator @${handle}`;

  bodyEl.innerHTML = `
    <div class="muted" style="margin-bottom: 8px;">
      ${creatorInfo ? `Phone: <strong>${escapeHTML(creatorInfo.phone || "-")}</strong> &bull; Status: <strong>${escapeHTML(creatorInfo.status || "pending")}</strong>` : `Handle: <strong>@${escapeHTML(handle)}</strong>`}
    </div>
    <div class="ref-link-box" style="margin-bottom: 12px;">
      <input type="text" value="${escapeHTML(refLink)}" readonly />
      <button type="button" class="btn btn-small btn-primary" data-copy-ref="${escapeHTML(refLink)}">Copy Link</button>
    </div>
    <div class="creator-stats-grid">
      <div class="stat-box">
        <span class="muted">Confirmed Commission</span>
        <strong>${money(confirmedCommAmt)}</strong>
      </div>
      <div class="stat-box">
        <span class="muted">5-Din Wait (Return Hold)</span>
        <strong>${money(hold5dCommAmt)}</strong>
      </div>
      <div class="stat-box">
        <span class="muted">Total Active Earned</span>
        <strong>${money(totalEarned)}</strong>
      </div>
      <div class="stat-box">
        <span class="muted">Paid to Creator</span>
        <strong>${money(totalPaid)}</strong>
      </div>
      <div class="stat-box">
        <span class="muted">Balance Pending</span>
        <strong>${money(totalUnpaid)}</strong>
      </div>
      <div class="stat-box">
        <span class="muted">Orders (Del / Canc)</span>
        <strong>${deliveredCount} / ${cancelledCount}</strong>
      </div>
    </div>

    <h4 style="margin-top: 16px;">Commission &amp; 5-Day Hold Status</h4>
    ${enrichedComms.length ? enrichedComms.map(({ cm, linkedOrder, hold, effectiveAmt }) => {
      const pSt = String(cm.payout_status || "unpaid").toLowerCase();
      const isCancelled = hold.bucket === "cancelled";
      const isPaid = pSt === "paid";
      return `
        <div class="list-item-box" style="gap: 8px; flex-wrap: wrap;">
          <div>
            <strong>${money(effectiveAmt)}</strong>
            ${linkedOrder?.order_number ? `<span class="muted" style="font-size:0.82rem;"> &bull; Order: ${escapeHTML(linkedOrder.order_number)}</span>` : ""}
            <div class="muted" style="font-size: 0.84rem;">
              Status: <span class="tag ${escapeHTML(hold.tagClass)}">${escapeHTML(hold.label)}</span>
              <div style="font-size:0.78rem; margin-top:2px;">${escapeHTML(hold.detail)}</div>
            </div>
          </div>
          ${isCancelled
            ? `<span class="muted">Cancelled (₹0)</span>`
            : `<button type="button" class="btn btn-small btn-primary" data-toggle-payout="${escapeHTML(cm.id)}" data-next-payout="${isPaid ? "unpaid" : "paid"}">
                Mark ${isPaid ? "Unpaid" : "Paid"}
              </button>`
          }
        </div>
      `;
    }).join("") : `<p class="muted" style="margin-top: 6px;">No commission entries yet.</p>`}

    <h4 style="margin-top: 16px;">Orders Through This Creator (${cOrders.length} &bull; Active: ${confirmedCount})</h4>
    ${cOrders.length ? cOrders.map(o => {
      const st = String(o.status || "pending").toLowerCase();
      return `
        <div class="list-item-box" style="flex-direction: column; align-items: flex-start; gap: 4px;">
          <div style="width: 100%; display: flex; justify-content: space-between;">
            <strong>${escapeHTML(o.order_number || "ORDER")} - ${escapeHTML(o.customer_name || "")}</strong>
            <span>${money(o.amount)}</span>
          </div>
          <div class="muted" style="font-size: 0.84rem;">
            ${o.product_name ? `Product: ${escapeHTML(o.product_name)} &bull; ` : ""}
            Status: <span class="tag ${st === "cancelled" ? "cancelled" : st === "delivered" ? "delivered" : ""}">${escapeHTML(st)}</span>
          </div>
        </div>
      `;
    }).join("") : `<p class="muted" style="margin-top: 6px;">No orders through this creator yet.</p>`}
  `;

  modal.classList.remove("hidden");
}

function openQuickCommissionModal(productId) {
  if (!isAdminLoggedIn) return;
  const prod = products.find(item => String(item.id) === String(productId));
  if (!prod) return;

  const modal = document.getElementById("productCommissionModal");
  const form = document.getElementById("quickCommissionForm");
  const titleEl = document.getElementById("quickCommTitle");
  const msgEl = document.getElementById("quickCommissionMessage");
  if (!modal || !form) return;

  msgEl?.classList.add("hidden");
  if (titleEl) titleEl.textContent = `Commission: ${prod.name}`;

  form.querySelector('input[name="product_id"]').value = prod.id;
  form.querySelector('select[name="payout_mode"]').value =
    String(prod.payout_mode || "original_50_50");
  const lifeComm = getEffectiveLifetimeCommission(prod);
  form.querySelector('select[name="commission_type"]').value =
    String(prod.commission_type || "percent");
  form.querySelector('input[name="commission_value"]').value =
    Number(prod.commission_value ?? 10);
  form.querySelector('select[name="parent_commission_type"]').value =
    String(prod.parent_commission_type || "percent");
  form.querySelector('input[name="parent_commission_value"]').value =
    Number(prod.parent_commission_value ?? 0);
  form.querySelector('select[name="lifetime_commission_type"]').value =
    lifeComm.type;
  form.querySelector('input[name="lifetime_commission_value"]').value =
    lifeComm.value;

  modal.classList.remove("hidden");
}

async function renderLoggedInCustomerOrders(acct) {
  const listEl = document.getElementById("customerOrdersList");
  const sumEl = document.getElementById("customerAccountSummary");
  if (!listEl) return;

  if (sumEl && acct) {
    sumEl.classList.remove("hidden");
    sumEl.innerHTML = `
      <div><strong>Logged In:</strong> ${escapeHTML(acct.name || "Customer")} ${acct.username ? `(@${escapeHTML(acct.username)})` : ""}</div>
      <div><strong>Phone:</strong> ${escapeHTML(acct.phone || "-")} &bull; <strong>Ref:</strong> ${acct.bound_ref ? `@${escapeHTML(acct.bound_ref)}` : "Direct"}</div>
      <div class="muted" style="font-size: 0.78rem;">Aapke phone number se jude saare orders neeche dikh rahe hain — Order ID yaad rakhne ki zaroorat nahi.</div>
    `;
  }

  if (!acct?.phone) {
    listEl.innerHTML = `<p class="muted">Phone number linked nahi hai.</p>`;
    return;
  }

  listEl.innerHTML = `<p class="muted">Orders load ho rahe hain...</p>`;
  const { data: rows, error } = await supabaseClient
    .from("orders")
    .select("*")
    .eq("customer_phone", acct.phone)
    .order("created_at", { ascending: false });

  if (error) {
    listEl.innerHTML = `<p class="muted">Orders load karne mein dikkat aayi.</p>`;
    return;
  }

  const myOrders = rows || [];
  if (!myOrders.length) {
    listEl.innerHTML = `<p class="muted">Is account/phone (${escapeHTML(acct.phone)}) par abhi koi order nahi mila.</p>`;
    return;
  }

  listEl.innerHTML = `<h4 style="margin-bottom: 8px;">Aapke Orders (${myOrders.length})</h4>` + myOrders.map(o => {
    const st = String(o.status || "pending").toLowerCase();
    const canCancel = st === "pending" || st === "confirmed";
    return `
      <div class="list-item-box" style="flex-direction: column; align-items: flex-start; gap: 6px; margin-bottom: 8px;">
        <div style="width: 100%; display: flex; justify-content: space-between; align-items: center;">
          <strong>${escapeHTML(o.order_number || "ORDER")} &bull; ${escapeHTML(o.product_name || "Order")}</strong>
          <span>${money(o.amount)}</span>
        </div>
        <div class="muted" style="font-size: 0.82rem;">
          ${o.size && !String(o.product_name || "").includes(`(${o.size})`) ? `Size: <strong>${escapeHTML(o.size)}</strong> &bull; ` : ""}Qty: ${escapeHTML(o.quantity || 1)} &bull; Status: <span class="tag ${st === "cancelled" ? "cancelled" : st === "delivered" ? "delivered" : ""}">${escapeHTML(st)}</span>
        </div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          <button type="button" class="btn btn-small" data-copy-ref="${escapeHTML(o.order_number || "")}">Copy ID</button>
          ${canCancel ? `<button type="button" class="del-btn" data-customer-cancel="${escapeHTML(o.id)}">Cancel Order</button>` : ""}
        </div>
      </div>
    `;
  }).join("");
}

function openCustomerAccountModal() {
  hardenPasswordInputs();
  const modal = document.getElementById("customerAccountModal");
  const form = document.getElementById("customerAccountForm");
  const loginForm = document.getElementById("customerLoginForm");
  const sumEl = document.getElementById("customerAccountSummary");
  const listEl = document.getElementById("customerOrdersList");
  const msgEl = document.getElementById("customerAccountMessage");
  if (!modal || !form) return;

  msgEl?.classList.add("hidden");
  if (listEl) listEl.innerHTML = "";
  const saved = getSavedCustomerAccount();
  const activeRef = getActiveRefCode();

  const nameInp = form.querySelector('input[name="customer_name"]');
  if (nameInp) nameInp.value = saved?.name || "";
  form.querySelector('input[name="customer_phone"]').value = saved?.phone || "";
  form.querySelector('input[name="username"]').value = saved?.username || "";
  form.querySelector('input[name="bound_ref"]').value =
    (saved?.bound_ref || activeRef || "");

  if (loginForm && saved?.username) {
    loginForm.querySelector('input[name="username"]').value = saved.username;
  }

  if (saved?.username && saved?.phone) {
    switchAccountModalTab("login");
    renderLoggedInCustomerOrders(saved);
  } else if (sumEl && saved?.phone) {
    switchAccountModalTab("signup");
    sumEl.classList.remove("hidden");
    sumEl.innerHTML = `
      <div><strong>Saved Phone:</strong> ${escapeHTML(saved.name || "Customer")} (${escapeHTML(saved.phone)})</div>
      <div><strong>Referred By Creator:</strong> ${saved.bound_ref ? `@${escapeHTML(saved.bound_ref)}` : "Direct (No Creator)"}</div>
      <div class="muted" style="font-size: 0.8rem;">Username aur Password set karein taaki bina Order ID ke orders ek jagah dikhein.</div>
    `;
  } else {
    switchAccountModalTab("signup");
    sumEl?.classList.add("hidden");
  }

  modal.classList.remove("hidden");
}

async function openAdminModal() {
  hardenPasswordInputs();
  const modal = document.getElementById("adminModal");
  modal?.classList.remove("hidden");
  await refreshAdminState();
}

async function refreshAdminState() {
  const { data } = await supabaseClient.auth.getSession();
  const loggedIn = Boolean(data?.session);
  const prevLoggedIn = isAdminLoggedIn;
  isAdminLoggedIn = loggedIn;

  const loginSec = document.getElementById("adminLoginSection");
  const prodSec = document.getElementById("adminProductSection");

  if (loginSec) loginSec.classList.toggle("hidden", loggedIn);
  if (prodSec) prodSec.classList.toggle("hidden", !loggedIn);

  if (prevLoggedIn !== loggedIn) {
    renderProducts();
  }

  if (loggedIn) {
    renderAdminProducts();
    fetchCreators();
    fetchOrdersAndReports();
    fetchCommissions();
    fetchAdminCancelRequests();
  }
}

async function syncInitialSessionState() {
  try {
    const { data } = await supabaseClient.auth.getSession();
    const loggedIn = Boolean(data?.session);
    if (loggedIn !== isAdminLoggedIn) {
      isAdminLoggedIn = loggedIn;
      renderProducts();
    }
  } catch {}
}

const CANCEL_REQUESTS_LOCAL_KEY = "hulle_cancel_requests_local";

function getLocalCancelRequests() {
  try {
    const raw = localStorage.getItem(CANCEL_REQUESTS_LOCAL_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalCancelRequests(list) {
  try {
    localStorage.setItem(CANCEL_REQUESTS_LOCAL_KEY, JSON.stringify(list));
  } catch {}
}

async function createCancelRequest({ customerName, customerPhone, reason }) {
  const cleanName = String(customerName || "").trim();
  const cleanPhone = String(customerPhone || "").trim();
  const cleanReason = String(reason || "").trim();

  const localEntry = {
    id: "loc-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
    customer_name: cleanName,
    customer_phone: cleanPhone,
    reason: cleanReason || "Order ID forgotten — requested by customer",
    status: "pending",
    created_at: new Date().toISOString()
  };

  try {
    const { data, error } = await supabaseClient
      .from("cancel_requests")
      .insert([{
        customer_name: cleanName,
        customer_phone: cleanPhone,
        reason: localEntry.reason,
        status: "pending"
      }])
      .select()
      .single();

    if (!error && data) {
      return { ok: true, id: data.id };
    }
  } catch {}

  const list = getLocalCancelRequests();
  list.unshift(localEntry);
  saveLocalCancelRequests(list);
  return { ok: true, id: localEntry.id };
}

async function fetchAdminCancelRequests() {
  const el = document.getElementById("adminCancelRequestList");
  if (!el) return;

  let dbRows = [];
  try {
    const { data, error } = await supabaseClient
      .from("cancel_requests")
      .select("*")
      .order("created_at", { ascending: false });
    if (!error && Array.isArray(data)) {
      dbRows = data;
    }
  } catch {}

  const localRows = getLocalCancelRequests();
  const combined = [...dbRows, ...localRows];

  if (!combined.length) {
    el.innerHTML = `<p class="muted">Abhi koi cancellation request nahi aayi hai.</p>`;
    return;
  }

  el.innerHTML = combined.map(req => {
    const st = String(req.status || "pending").toLowerCase();
    const matchedOrders = ordersData.filter(o => {
      const samePhone = String(o.customer_phone || "").trim() === String(req.customer_phone || "").trim();
      const sameName = !req.customer_name || String(o.customer_name || "").trim().toLowerCase().includes(String(req.customer_name || "").trim().toLowerCase());
      return samePhone && sameName;
    });
    const targetOrder = matchedOrders.find(o => {
      const os = String(o.status || "").toLowerCase();
      return os === "pending" || os === "confirmed";
    }) || matchedOrders[0];

    return `
      <div class="list-item-box" style="flex-direction: column; align-items: flex-start; gap: 8px; margin-bottom: 10px;">
        <div style="width: 100%; display: flex; justify-content: space-between; align-items: center;">
          <strong>${escapeHTML(req.customer_name || "Customer")} &bull; ${escapeHTML(req.customer_phone || "")}</strong>
          <span class="tag ${st === "approved" || st === "cancelled" ? "cancelled" : ""}">${escapeHTML(st)}</span>
        </div>
        ${req.reason ? `<div class="muted" style="font-size: 0.84rem;">Note: ${escapeHTML(req.reason)}</div>` : ""}
        <div style="font-size: 0.84rem;">
          Matched Order: ${targetOrder
            ? `<strong>${escapeHTML(targetOrder.order_number || "ORDER")}</strong> (${escapeHTML(targetOrder.product_name || "Order")} &bull; ${money(targetOrder.amount)} &bull; Status: <strong>${escapeHTML(targetOrder.status || "pending")}</strong>)`
            : `<span class="muted">Is name/phone se koi matching order nahi mila — Orders tab mein check karein.</span>`
          }
        </div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          ${targetOrder && String(targetOrder.status || "").toLowerCase() !== "cancelled"
            ? `<button type="button" class="del-btn" data-approve-cancel-req="${escapeHTML(req.id)}" data-req-order-id="${escapeHTML(targetOrder.id)}">Approve &amp; Cancel Order</button>`
            : ""
          }
          <button type="button" class="btn btn-small" data-dismiss-cancel-req="${escapeHTML(req.id)}">Dismiss Request</button>
        </div>
      </div>
    `;
  }).join("");
}

async function resolveCancelRequestStatus(reqId, newStatus, orderIdToCancel = "") {
  if (orderIdToCancel) {
    await cancelOrderAndCommission(orderIdToCancel);
  }
  try {
    await supabaseClient
      .from("cancel_requests")
      .update({ status: newStatus })
      .eq("id", reqId);
  } catch {}

  const localList = getLocalCancelRequests();
  const updatedLocal = localList.map(item =>
    String(item.id) === String(reqId) ? { ...item, status: newStatus } : item
  );
  saveLocalCancelRequests(updatedLocal);

  await fetchOrdersAndReports();
  await fetchCommissions();
  await fetchAdminCancelRequests();
}

function ensureOrderFlowSelector(form) {
  if (!form) return null;
  let modeSelect = form.querySelector('select[name="payout_mode"]');
  let flowWrap = form.querySelector('#hulleOrderFlowSelectorWrap');
  if (!flowWrap) {
    flowWrap = document.createElement('div');
    flowWrap.id = 'hulleOrderFlowSelectorWrap';
    flowWrap.style.cssText = 'background:rgba(245,158,11,0.08); border:1px solid rgba(245,158,11,0.35); border-radius:10px; padding:10px; margin:8px 0;';
    const initialVal = modeSelect ? String(modeSelect.value || 'original_50_50') : 'original_50_50';
    const isDirect = initialVal === 'direct_link';
    flowWrap.innerHTML = `
      <div style="font-size:0.85rem; font-weight:700; margin-bottom:6px;">Order Kaise Aayega? (Har product ke link ke saath chunein)</div>
      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        <button type="button" class="btn btn-small ${!isDirect ? 'btn-primary' : ''}" data-order-flow-choice="admin_form">Order Form + Admin Panel (Track Order)</button>
        <button type="button" class="btn btn-small ${isDirect ? 'btn-primary' : ''}" data-order-flow-choice="direct_link">Direct Link (Seedha External Buy)</button>
      </div>
      <div id="hulleOrderFlowHint" class="muted" style="font-size:0.78rem; margin-top:6px;">
        ${isDirect
          ? 'Direct Link: Customer tap karte hi seedha tumhare product link par jayega (store order form nahi khulega).'
          : 'Order Form + Admin Panel: Customer store form bharega, order Admin Orders tab mein aayega, aur wahin se product link khol kar fulfill kar paoge.'}
      </div>
    `;
    const linkInput = form.querySelector('input[name="link"]');
    if (linkInput && linkInput.parentElement) {
      linkInput.parentElement.insertAdjacentElement('afterend', flowWrap);
    } else {
      form.appendChild(flowWrap);
    }

    const syncButtons = val => {
      const directMode = val === 'direct_link';
      if (modeSelect) modeSelect.value = val;
      flowWrap.querySelectorAll('[data-order-flow-choice]').forEach(btn => {
        const isChoiceDirect = btn.dataset.orderFlowChoice === 'direct_link';
        btn.classList.toggle('btn-primary', isChoiceDirect === directMode);
      });
      const hint = flowWrap.querySelector('#hulleOrderFlowHint');
      if (hint) {
        hint.textContent = directMode
          ? 'Direct Link: Customer tap karte hi seedha tumhare product link par jayega (store order form nahi khulega).'
          : 'Order Form + Admin Panel: Customer store form bharega, order Admin Orders tab mein aayega, aur wahin se product link khol kar fulfill kar paoge.';
      }
    };

    flowWrap.addEventListener('click', ev => {
      const btn = ev.target instanceof HTMLElement ? ev.target.closest('[data-order-flow-choice]') : null;
      if (!btn) return;
      const choice = btn.dataset.orderFlowChoice === 'direct_link' ? 'direct_link' : 'original_50_50';
      syncButtons(choice);
    });

    if (modeSelect) {
      modeSelect.addEventListener('change', () => {
        syncButtons(modeSelect.value === 'direct_link' ? 'direct_link' : 'original_50_50');
      });
    }
  }
  return flowWrap;
}

function hardenPasswordInputs() {
  document.querySelectorAll('input[type="password"]').forEach(inp => {
    if (!(inp instanceof HTMLInputElement)) return;
    const isNewPw = inp.name === 'new_password' || inp.closest('#customerAccountForm') || inp.closest('#creatorForm');
    inp.setAttribute('autocomplete', isNewPw ? 'new-password' : 'current-password');
    inp.setAttribute('autocorrect', 'off');
    inp.setAttribute('autocapitalize', 'none');
    inp.setAttribute('spellcheck', 'false');
    if (inp.hasAttribute('readonly')) {
      inp.removeAttribute('readonly');
    }
  });
}

async function confirmOrderStatusDirect(id, status) {
  const cleanId = String(id || "").trim();
  const cleanStatus = String(status || "confirmed").trim().toLowerCase();
  if (!cleanId) return;

  try {
    if (cleanStatus === "cancelled") {
      await cancelOrderAndCommission(cleanId);
    } else {
      const { data, error } = await supabaseClient
        .from("orders")
        .update({ status: cleanStatus })
        .eq("id", cleanId)
        .select();

      if (error) {
        alert("Order status update nahi ho paya: " + error.message);
        return;
      }
      if (!data || data.length === 0) {
        alert("Order row update nahi hui (id: " + cleanId + "). Supabase RLS/policy check karein.");
        return;
      }
    }
    await fetchOrdersAndReports();
    await fetchCommissions();
  } catch (err) {
    alert("Error updating order: " + (err?.message || err));
  }
}

const PRODUCT_CUSTOMISE_LINK_KEY = "hulle_product_customise_links";

function getProductCustomiseLinks() {
  try {
    const raw = localStorage.getItem(PRODUCT_CUSTOMISE_LINK_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function setProductCustomiseLink(productId, url) {
  if (!productId) return;
  try {
    const map = getProductCustomiseLinks();
    const clean = String(url || "").trim();
    if (clean) {
      map[String(productId)] = clean;
    } else {
      delete map[String(productId)];
    }
    localStorage.setItem(PRODUCT_CUSTOMISE_LINK_KEY, JSON.stringify(map));
  } catch {}
}

function getEffectiveCustomiseLink(product) {
  const map = getProductCustomiseLinks();
  const localLink = product?.id ? map[String(product.id)] : "";
  const saved = String(
    localLink ||
    product?.customise_link ||
    product?.customize_link ||
    ""
  ).trim();
  if (saved) return saved;
  // Fallback to product's affiliate_link if it's a customise product and affiliate_link was used
  if (isCustomiseProduct(product)) {
    const prodLink = String(product?.affiliate_link || product?.affiliate_url || "").trim();
    if (prodLink) return prodLink;
  }
  return INSTAGRAM_URL;
}

function isCustomiseProduct(product) {
  const pType = String(product?.product_type || product?.type || "").trim().toLowerCase();
  const cat = String(product?.category || "").trim().toLowerCase();
  const name = String(product?.name || "").trim().toLowerCase();
  return pType === "customise" || pType === "customize" || cat.includes("custom") || name.includes("customise") || name.includes("customize");
}

function showOrderConfirmationPage({
  orderNumber,
  product,
  selectedSize,
  quantity,
  amount,
  customerName,
  customerPhone,
  customerAddress,
  refCode,
  acctNote
}) {
  // Hide order form modal so confirmation opens as a clean full-screen page
  document.getElementById("customerOrderModal")?.classList.add("hidden");

  let pageEl = document.getElementById("hulleOrderConfirmationPage");
  if (!pageEl) {
    pageEl = document.createElement("div");
    pageEl.id = "hulleOrderConfirmationPage";
    pageEl.style.cssText = [
      "position:fixed",
      "inset:0",
      "z-index:9999",
      "background:#0f1115",
      "color:#f3f4f6",
      "overflow-y:auto",
      "padding:20px 16px 40px",
      "display:flex",
      "justify-content:center",
      "align-items:flex-start"
    ].join(";");
    document.body.appendChild(pageEl);
  }

  const customOrder = isCustomiseProduct(product);
  const targetCustomiseUrl = getEffectiveCustomiseLink(product);
  const isInstaTarget = /instagram\.com/i.test(targetCustomiseUrl);
  const customBtnLabel = isInstaTarget
    ? "Connect to Instagram (Send Design)"
    : "Open Customise Form (Send Design)";

  const customBlock = customOrder
    ? `
      <div style="background:linear-gradient(135deg, rgba(236,72,153,0.16), rgba(245,158,11,0.16)); border:1px solid rgba(245,158,11,0.45); border-radius:14px; padding:14px; margin-top:14px; text-align:left;">
        <div style="font-weight:700; font-size:0.98rem; color:#fbbf24; margin-bottom:6px;">
          Customise Design Step — Apna Design Bhejein
        </div>
        <p style="margin:0 0 10px; font-size:0.86rem; line-height:1.45; color:#e5e7eb;">
          Aapne <strong>Customise</strong> product order kiya hai. Apna photo, naam ya design bhejne ke liye neeche button par tap karein aur apni Order ID (<strong>${escapeHTML(orderNumber)}</strong>) share karein.
        </p>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <a href="${escapeHTML(targetCustomiseUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary" style="flex:1; min-width:200px; text-align:center; background:linear-gradient(90deg,#ec4899,#f59e0b); border:none; color:#111827; font-weight:700;">
            ${customBtnLabel}
          </a>
          <button type="button" class="btn btn-small" data-copy-ref="Order ID: ${escapeHTML(orderNumber)} | Product: ${escapeHTML(product?.name || "")} | Size: ${escapeHTML(selectedSize)}">
            Copy Order Message
          </button>
        </div>
      </div>
    `
    : "";

  pageEl.innerHTML = `
    <div style="width:100%; max-width:540px; background:#171a21; border:1px solid rgba(255,255,255,0.1); border-radius:18px; padding:20px; box-shadow:0 20px 50px rgba(0,0,0,0.55);">
      <div style="text-align:center; padding-bottom:14px; border-bottom:1px solid rgba(255,255,255,0.08);">
        <div style="width:54px; height:54px; border-radius:50%; background:rgba(16,185,129,0.16); border:1px solid rgba(16,185,129,0.45); color:#34d399; font-size:1.6rem; display:inline-flex; align-items:center; justify-content:center; margin-bottom:10px;">
          &#10003;
        </div>
        <h2 style="margin:0 0 4px; font-size:1.3rem;">Your Order Confirmation</h2>
        <p class="muted" style="margin:0; font-size:0.86rem;">Thank you! Aapka order successfully place ho gaya hai.</p>
      </div>

      <div style="margin-top:14px; background:#111318; border:1px solid rgba(245,158,11,0.3); border-radius:12px; padding:12px; display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
        <div>
          <div class="muted" style="font-size:0.76rem;">Order ID (Track / Cancel ke liye)</div>
          <strong style="font-size:1.12rem; color:#fbbf24; letter-spacing:0.5px;">${escapeHTML(orderNumber)}</strong>
        </div>
        <button type="button" class="btn btn-small btn-primary" data-copy-ref="${escapeHTML(orderNumber)}">Copy Order ID</button>
      </div>

      ${customBlock}

      <div style="margin-top:14px; background:#111318; border-radius:12px; padding:14px; display:flex; flex-direction:column; gap:8px; font-size:0.9rem;">
        <div style="font-weight:700; color:#f9fafb; border-bottom:1px solid rgba(255,255,255,0.07); padding-bottom:6px;">Order Details</div>
        <div style="display:flex; justify-content:space-between; gap:12px;">
          <span class="muted">Product</span>
          <strong style="text-align:right;">${escapeHTML(product?.name || "")}</strong>
        </div>
        <div style="display:flex; justify-content:space-between; gap:12px;">
          <span class="muted">Category</span>
          <span>${escapeHTML(product?.category || "Standard")}</span>
        </div>
        <div style="display:flex; justify-content:space-between; gap:12px;">
          <span class="muted">Size &amp; Qty</span>
          <span><strong>${escapeHTML(selectedSize)}</strong> &times; ${escapeHTML(quantity)}</span>
        </div>
        <div style="display:flex; justify-content:space-between; gap:12px;">
          <span class="muted">Total Amount</span>
          <strong style="color:#34d399; font-size:1rem;">${money(amount)}</strong>
        </div>
        <div style="display:flex; justify-content:space-between; gap:12px;">
          <span class="muted">Status</span>
          <span class="tag">Pending Confirmation</span>
        </div>
        ${refCode ? `
        <div style="display:flex; justify-content:space-between; gap:12px;">
          <span class="muted">Creator Ref</span>
          <span>@${escapeHTML(refCode)}</span>
        </div>` : ""}
      </div>

      <div style="margin-top:12px; background:#111318; border-radius:12px; padding:14px; display:flex; flex-direction:column; gap:6px; font-size:0.88rem;">
        <div style="font-weight:700; color:#f9fafb; border-bottom:1px solid rgba(255,255,255,0.07); padding-bottom:6px;">Delivery Details</div>
        <div><strong>${escapeHTML(customerName)}</strong> &bull; ${escapeHTML(customerPhone)}</div>
        <div class="muted" style="line-height:1.45;">${escapeHTML(customerAddress)}</div>
      </div>

      ${acctNote ? `<div class="message success" style="margin-top:12px;">${escapeHTML(acctNote.trim())}</div>` : ""}

      <div style="margin-top:16px; display:flex; gap:10px; flex-wrap:wrap;">
        <button type="button" id="closeOrderConfirmationPageBtn" class="btn btn-primary full-width">Continue Shopping</button>
      </div>
    </div>
  `;

  pageEl.classList.remove("hidden");
  pageEl.style.display = "flex";
  pageEl.scrollTop = 0;

  pageEl.querySelector("#closeOrderConfirmationPageBtn")?.addEventListener("click", () => {
    pageEl.style.display = "none";
    pageEl.classList.add("hidden");
  });
}

function ensureCustomiseTypeTabAndOption() {
  // 1. Add Customise pill to #typeFilters bar (next to HULLE Originals & Partner Picks)
  const typeBar = document.getElementById("typeFilters");
  if (typeBar && !typeBar.querySelector('[data-filter="customise"]')) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "hulle-main-pill";
    btn.dataset.filter = "customise";
    btn.textContent = "Customise";
    typeBar.appendChild(btn);
  }

  // 2. Add "Customise" option to Admin Product Form type dropdown (select[name="type"])
  const prodForm = document.getElementById("productForm");
  const typeSelect = prodForm?.querySelector('select[name="type"]');
  if (typeSelect && !Array.from(typeSelect.options).some(o => o.value.toLowerCase() === "customise")) {
    const opt = document.createElement("option");
    opt.value = "customise";
    opt.textContent = "Customise (Design on Instagram)";
    typeSelect.appendChild(opt);
  }

  // 3. Inject "Customise Form / Instagram Link" field into Admin #productForm
  if (prodForm && !prodForm.querySelector('#hulleCustomiseLinkWrap')) {
    const wrap = document.createElement("div");
    wrap.id = "hulleCustomiseLinkWrap";
    wrap.style.cssText = "background:rgba(236,72,153,0.08); border:1px solid rgba(236,72,153,0.35); border-radius:10px; padding:10px; margin:8px 0;";
    wrap.innerHTML = `
      <label style="display:block; font-size:0.85rem; font-weight:700; color:#f9a8d4; margin-bottom:4px;">
        Customise Form / Instagram Link (Optional — Customise product ke liye)
      </label>
      <input
        type="url"
        name="customise_link"
        placeholder="https://www.instagram.com/your_account ya Google Form link..."
        style="width:100%;"
      />
      <div class="muted" style="font-size:0.78rem; margin-top:4px;">
        Agar ye Customise product hai toh order place hone ke baad customer isi link par design bhejne jayega (khali chhodne par default Instagram khulega).
      </div>
    `;

    const catSelect = prodForm.querySelector('#productCategorySelect');
    const toggleCustomiseWrap = () => {
      const tVal = String(typeSelect?.value || "").toLowerCase();
      const cVal = String(catSelect?.value || "").toLowerCase();
      const isCustSelected = tVal === "customise" || cVal.includes("custom");
      wrap.style.display = isCustSelected ? "block" : "none";
    };

    const flowWrap = prodForm.querySelector('#hulleOrderFlowSelectorWrap');
    const linkInput = prodForm.querySelector('input[name="link"]');
    if (flowWrap) {
      flowWrap.insertAdjacentElement("afterend", wrap);
    } else if (linkInput && linkInput.parentElement) {
      linkInput.parentElement.insertAdjacentElement("afterend", wrap);
    } else {
      prodForm.appendChild(wrap);
    }

    typeSelect?.addEventListener("change", toggleCustomiseWrap);
    catSelect?.addEventListener("change", toggleCustomiseWrap);
    toggleCustomiseWrap();
  }
}

function setupEvents() {
  ensureOrderFlowSelector(document.getElementById('productForm'));
  ensureCustomiseTypeTabAndOption();
  hardenPasswordInputs();

  const yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  document.querySelectorAll("#gridColsSwitcher [data-grid-cols]").forEach(btn => {
    btn.addEventListener("click", () => {
      const cols = Number(btn.dataset.gridCols || 4);
      applyProductGridCols(cols);
    });
  });

  window.addEventListener("resize", () => {
    applyProductGridCols(activeGridCols);
  });

  // Top primary filters: All / HULLE Originals / Creator or Partner Picks
  document.querySelectorAll("#typeFilters .hulle-main-pill").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#typeFilters .hulle-main-pill").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      activeTypeFilter = btn.dataset.filter || "all";
      setActiveRole("customer");
      renderProducts();
    });
  });

  // Bottom dock Home & Category
  document.getElementById("dockHomeBtn")?.addEventListener("click", () => {
    closeCornerMenu();
    setActiveRole("customer");
    setCategoryDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  document.getElementById("brandHomeLink")?.addEventListener("click", () => {
    setActiveRole("customer");
    setCategoryDrawerOpen(false);
  });

  document.getElementById("dockCategoryBtn")?.addEventListener("click", () => {
    closeCornerMenu();
    setActiveRole("customer");
    const nextState = !isCategoryDrawerOpen();
    setCategoryDrawerOpen(nextState);
  });

  // Bottom-right corner Account menu: Normal / Creator / Admin
  const cornerMenu = document.getElementById("cornerAccountMenu");
  document.getElementById("cornerAccountToggle")?.addEventListener("click", e => {
    e.stopPropagation();
    cornerMenu?.classList.toggle("hidden");
  });

  document.getElementById("cornerNormalAccountBtn")?.addEventListener("click", () => {
    closeCornerMenu();
    openCustomerAccountModal();
  });

  document.getElementById("cornerCreatorAccountBtn")?.addEventListener("click", async () => {
    closeCornerMenu();
    setActiveRole("influencer");
    setCategoryDrawerOpen(false);
    if (typeof window.__openSavedCreatorIfAny === "function") {
      await window.__openSavedCreatorIfAny();
    }
    document.getElementById("influencerSection")?.scrollIntoView({ behavior: "smooth" });
  });

  document.getElementById("cornerAdminAccountBtn")?.addEventListener("click", async () => {
    closeCornerMenu();
    await openAdminModal();
  });

  document.getElementById("backToStoreFromCreator")?.addEventListener("click", () => {
    setActiveRole("customer");
    setCategoryDrawerOpen(false);
  });

  // Customer Order Modal Events
  const custOrderModal = document.getElementById("customerOrderModal");
  const custOrderForm = document.getElementById("customerOrderForm");
  document.getElementById("closeCustomerOrderModal")?.addEventListener("click", () => {
    custOrderModal?.classList.add("hidden");
  });

  const qtyInput = custOrderForm?.querySelector('input[name="quantity"]');
  qtyInput?.addEventListener("input", () => {
    if (!selectedOrderProduct) return;
    const qty = Math.max(1, Number(qtyInput.value || 1));
    const totalEl = document.getElementById("customerOrderTotal");
    if (totalEl) totalEl.textContent = money(Number(selectedOrderProduct.price || 0) * qty);
  });

  custOrderForm?.addEventListener("submit", async e => {
    e.preventDefault();
    const msgEl = document.getElementById("customerOrderMessage");
    const receiptEl = document.getElementById("customerOrderReceipt");
    if (!selectedOrderProduct) return;

    const fd = new FormData(custOrderForm);
    const customerName = String(fd.get("customer_name") || "").trim();
    const customerPhone = String(fd.get("customer_phone") || "").trim();
    const addrPincode = String(fd.get("addr_pincode") || "").trim();
    const addrHouse = String(fd.get("addr_house") || "").trim();
    const addrArea = String(fd.get("addr_area") || "").trim();
    const addrLandmark = String(fd.get("addr_landmark") || "").trim();
    const addrCity = String(fd.get("addr_city") || "").trim();
    const addrState = String(fd.get("addr_state") || "").trim();
    const customerAddress = [
      addrHouse,
      addrArea,
      addrLandmark ? `Near ${addrLandmark}` : "",
      addrCity,
      addrState,
      addrPincode ? `PIN: ${addrPincode}` : ""
    ].filter(Boolean).join(", ");
    const selectedSize = String(fd.get("selected_size") || "Free Size").trim();
    const quantity = Math.max(1, Number(fd.get("quantity") || 1));
    const typedRef = normalizeHandle(fd.get("ref_code") || getActiveRefCode());
    const { boundRef, priorOrderCount } = await resolveBoundRefAndOrderCount(customerPhone, typedRef);
    const refCode = boundRef || typedRef;
    await upsertCustomerAccountBinding(customerName, customerPhone, refCode);

    const isRepeatOrder = priorOrderCount >= 1;
    const amount = Number((Number(selectedOrderProduct.price || 0) * quantity).toFixed(2));
    const orderNumber = "HUL-" + Date.now().toString().slice(-6);

    const savedProdLink = getEffectiveAdminProductUrl(selectedOrderProduct);
    const savedCategory = String(selectedOrderProduct.category || "").trim() || null;
    const savedOrderType = String(
      selectedOrderProduct.product_type || selectedOrderProduct.type || "original"
    ).trim() || "original";
    const orderPayload = {
      order_number: orderNumber,
      product_id: String(selectedOrderProduct.id),
      product_name: `${selectedOrderProduct.name} (${selectedSize})`,
      category: savedCategory,
      product_type: savedOrderType,
      product_link: savedProdLink || null,
      size: selectedSize,
      quantity,
      customer_name: customerName,
      customer_phone: customerPhone,
      customer_address: customerAddress,
      pincode: addrPincode || null,
      city: addrCity || null,
      state: addrState || null,
      house_address: addrHouse || null,
      area_colony: addrArea || null,
      landmark: addrLandmark || null,
      amount,
      influencer_handle: refCode || null,
      ref_code: refCode || null,
      status: "pending"
    };

    let { data: orderRow, error } = await supabaseClient
      .from("orders")
      .insert([orderPayload])
      .select()
      .single();

    if (error && /column/i.test(error.message || "")) {
      const minimalPayload = {
        order_number: orderNumber,
        product_id: String(selectedOrderProduct.id),
        product_name: `${selectedOrderProduct.name} (${selectedSize})`,
        size: selectedSize,
        quantity,
        customer_name: customerName,
        customer_phone: customerPhone,
        customer_address: customerAddress,
        amount,
        influencer_handle: refCode || null,
        ref_code: refCode || null,
        status: "pending"
      };
      let retry = await supabaseClient
        .from("orders")
        .insert([minimalPayload])
        .select()
        .single();
      if (retry.error && /column.*size/i.test(retry.error.message || "")) {
        const noSizePayload = { ...minimalPayload };
        delete noSizePayload.size;
        retry = await supabaseClient
          .from("orders")
          .insert([noSizePayload])
          .select()
          .single();
      }
      orderRow = retry.data;
      error = retry.error;
    }

    if (error) {
      showMsg(msgEl, "Order failed: " + error.message, true);
      return;
    }

    if (refCode && orderRow?.id) {
      const comm = calculateProductCommission(selectedOrderProduct, amount, quantity, isRepeatOrder);
      if (comm.amount > 0) {
        await supabaseClient.from("commissions").insert([{
          order_id: orderRow.id,
          influencer_handle: refCode,
          ref_code: refCode,
          role_tier: "direct",
          commission_rate: comm.rate,
          commission_amount: comm.amount,
          payout_status: "unpaid"
        }]);
      }

      const parentHandle = await getCreatorParentHandle(refCode);
      const parentComm = calculateParentCommission(selectedOrderProduct, amount, quantity, Boolean(parentHandle));
      if (parentHandle && parentComm.amount > 0) {
        await supabaseClient.from("commissions").insert([{
          order_id: orderRow.id,
          influencer_handle: parentHandle,
          ref_code: parentHandle,
          role_tier: "parent",
          commission_rate: parentComm.rate,
          commission_amount: parentComm.amount,
          payout_status: "unpaid"
        }]);
      }
    }

    const optUsername = String(fd.get("account_username") || "").trim().toLowerCase();
    const optPassword = String(fd.get("account_password") || "");
    let acctNote = "";
    if (optUsername || optPassword) {
      if (optUsername && optPassword) {
        const resAcct = await saveOrUpdateCustomerCredentials({
          name: customerName,
          phone: customerPhone,
          username: optUsername,
          password: optPassword,
          boundRef: refCode
        });
        acctNote = resAcct.ok
          ? ` Account (@${optUsername}) bhi save ho gaya — ab bina Order ID ke My Account se orders dekh sakte hain.`
          : ` Note: ${resAcct.message}`;
      } else {
        acctNote = " Account ke liye username aur password dono bharein (ya guest order ke liye dono khali rakhein).";
      }
    }

    const orderedProdSnapshot = { ...selectedOrderProduct };
    msgEl?.classList.add("hidden");
    receiptEl?.classList.add("hidden");
    custOrderForm.reset();

    showOrderConfirmationPage({
      orderNumber,
      product: orderedProdSnapshot,
      selectedSize,
      quantity,
      amount,
      customerName,
      customerPhone,
      customerAddress,
      refCode,
      acctNote
    });
  });

  const cancelRequestForm = document.getElementById("cancelRequestForm");
  cancelRequestForm?.addEventListener("submit", async e => {
    e.preventDefault();
    const msgEl = document.getElementById("cancelRequestMessage");
    const fd = new FormData(cancelRequestForm);
    const customerName = String(fd.get("customer_name") || "").trim();
    const customerPhone = String(fd.get("customer_phone") || "").trim();
    const reason = String(fd.get("reason") || "").trim();

    if (!customerName || !customerPhone) {
      showMsg(msgEl, "Kripya apna naam aur mobile number dono daalein.", true);
      return;
    }

    const res = await createCancelRequest({ customerName, customerPhone, reason });
    if (res.ok) {
      cancelRequestForm.reset();
      showMsg(
        msgEl,
        "Cancellation request bhej di gayi hai! Admin aapke naam aur mobile number se order verify karke cancel kar dega.",
        false
      );
      if (isAdminLoggedIn) {
        fetchAdminCancelRequests();
      }
    }
  });

  // Customer Track & Cancel Order
  const trackOrderForm = document.getElementById("trackOrderForm");
  trackOrderForm?.addEventListener("submit", async e => {
    e.preventDefault();
    const msgEl = document.getElementById("trackOrderMessage");
    const resultEl = document.getElementById("trackedOrderResult");
    const fd = new FormData(trackOrderForm);
    const orderNumber = String(fd.get("order_number") || "").trim().toUpperCase();
    const phone = String(fd.get("customer_phone") || "").trim();

    msgEl?.classList.add("hidden");
    resultEl?.classList.add("hidden");

    if (!orderNumber || !phone) {
      showMsg(msgEl, "Security ke liye Order ID aur Registered Phone Number dono zaroori hain.", true);
      return;
    }

    const { data, error } = await supabaseClient
      .from("orders")
      .select("*")
      .eq("order_number", orderNumber)
      .eq("customer_phone", phone)
      .maybeSingle();

    if (error || !data) {
      showMsg(msgEl, "Order not found. Order ID aur Registered Phone Number dono match hone chahiye.", true);
      return;
    }

    const currStatus = String(data.status || "pending").toLowerCase();
    const canCancel = currStatus === "pending" || currStatus === "confirmed";

    if (resultEl) {
      resultEl.classList.remove("hidden");
      resultEl.innerHTML = `
        <div class="list-item-box" style="flex-direction: column; align-items: flex-start; gap: 8px;">
          <div style="width: 100%; display: flex; justify-content: space-between; align-items: center;">
            <strong>${escapeHTML(data.order_number)} &bull; ${escapeHTML(data.product_name || "Order")}</strong>
            <span class="tag ${currStatus === "cancelled" ? "cancelled" : currStatus === "delivered" ? "delivered" : ""}">${escapeHTML(currStatus)}</span>
          </div>
          <div class="muted">Customer: ${escapeHTML(data.customer_name)} &bull; Amount: ${money(data.amount)}</div>
          ${canCancel
            ? `<button type="button" class="del-btn" data-customer-cancel="${escapeHTML(data.id)}">Cancel This Order</button>`
            : `<span class="muted">${currStatus === "cancelled" ? "This order has been cancelled." : "Order is already shipped/delivered and cannot be cancelled online."}</span>`
          }
        </div>
      `;
    }
  });

  // Creator Application & Instant Creator Dashboard (with Password)
  const CREATOR_SESSION_KEY = "hulle_creator_session";
  const CREATOR_CREDS_KEY = "hulle_creator_credentials_map";

  function getSavedCreatorSession() {
    try {
      const raw = localStorage.getItem(CREATOR_SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveCreatorSession(sess) {
    try {
      localStorage.setItem(CREATOR_SESSION_KEY, JSON.stringify(sess));
    } catch {}
  }

  function getCreatorCredsMap() {
    try {
      const raw = localStorage.getItem(CREATOR_CREDS_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  function saveCreatorCreds(handle, passwordHash) {
    const clean = normalizeHandle(handle).toLowerCase();
    if (!clean) return;
    try {
      const map = getCreatorCredsMap();
      map[clean] = { password_hash: passwordHash, updated_at: Date.now() };
      localStorage.setItem(CREATOR_CREDS_KEY, JSON.stringify(map));
    } catch {}
  }

  const CREATOR_UPI_KEY = "hulle_creator_upi_map";
  function getCreatorUpiMap() {
    try {
      const raw = localStorage.getItem(CREATOR_UPI_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }
  function saveCreatorUpi(handle, upi) {
    const clean = normalizeHandle(handle).toLowerCase();
    if (!clean) return;
    try {
      const map = getCreatorUpiMap();
      map[clean] = String(upi || "").trim();
      localStorage.setItem(CREATOR_UPI_KEY, JSON.stringify(map));
    } catch {}
  }

  function buildProductReferralLink(handle, productId) {
    const clean = normalizeHandle(handle);
    const url = new URL(window.location.href);
    url.search = "";
    url.hash = "";
    url.searchParams.set("ref", clean);
    if (productId) url.searchParams.set("product", String(productId));
    return url.toString();
  }

  async function renderCreatorDashboardView({ handle, name = "", status = "pending", parentHandle = "", passwordHash = "", orderFilter = "all" }) {
    const cleanHandle = normalizeHandle(handle);
    const box = document.getElementById("creatorDashboardBox");
    const lookupInp = document.getElementById("creatorLookupHandleInput");
    if (!cleanHandle || !box) return;

    if (lookupInp) lookupInp.value = cleanHandle;

    let creatorRecord = null;
    try {
      const { data: crRow } = await supabaseClient
        .from("creator_requests")
        .select("*")
        .ilike("handle", cleanHandle)
        .maybeSingle();
      if (crRow) creatorRecord = crRow;
    } catch {}

    const displayName = String(creatorRecord?.name || name || cleanHandle).trim();
    const displayStatus = String(creatorRecord?.status || status || "pending");
    const displayParent = normalizeHandle(creatorRecord?.parent_handle || parentHandle || "");
    const refLink = buildReferralLink(cleanHandle);

    const [{ data: comms }, { data: refOrders }] = await Promise.all([
      supabaseClient
        .from("commissions")
        .select("*")
        .ilike("influencer_handle", cleanHandle)
        .order("created_at", { ascending: false }),
      supabaseClient
        .from("orders")
        .select("*")
        .or(`influencer_handle.ilike.${cleanHandle},ref_code.ilike.${cleanHandle}`)
        .order("created_at", { ascending: false })
    ]);

    const list = comms || [];
    const ordersList = refOrders || [];

    const totalEarned = list
      .filter(c => String(c.payout_status || "").toLowerCase() !== "cancelled")
      .reduce((s, c) => s + Number(c.commission_amount || 0), 0);
    const paidEarned = list
      .filter(c => String(c.payout_status || "").toLowerCase() === "paid")
      .reduce((s, c) => s + Number(c.commission_amount || 0), 0);
    const pendingEarned = Math.max(0, totalEarned - paidEarned);
    const cancelledOrders = list.filter(c => String(c.payout_status || "").toLowerCase() === "cancelled").length;

    const credsMap = getCreatorCredsMap();
    const hasPassword = Boolean(
      passwordHash ||
      credsMap[cleanHandle.toLowerCase()]?.password_hash ||
      creatorRecord?.password_hash
    );

    const savedUpi = getCreatorUpiMap()[cleanHandle.toLowerCase()] || creatorRecord?.upi_id || "";

    saveCreatorSession({
      name: displayName,
      handle: cleanHandle,
      status: displayStatus,
      parentHandle: displayParent,
      hasPassword
    });

    const filteredOrders = ordersList.filter(o => {
      const st = String(o.status || "pending").toLowerCase();
      if (orderFilter === "cancelled") return st === "cancelled";
      if (orderFilter === "active") return st !== "cancelled";
      return true;
    });

    const prodOptionsHtml = (products || []).map(p =>
      `<option value="${escapeHTML(p.id)}">${escapeHTML(p.name)} (${money(p.price)})</option>`
    ).join("");
    const firstProdLink = products?.[0] ? buildProductReferralLink(cleanHandle, products[0].id) : refLink;
    const waShareUrl = "https://wa.me/?text=" + encodeURIComponent(`Shop on HULLE using my creator link: ${refLink}`);

    box.classList.remove("hidden");
    box.innerHTML = `
      <div class="list-item-box" style="flex-direction: column; align-items: flex-start; gap: 14px;">
        <div style="width:100%; display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
          <div>
            <strong style="font-size:1.05rem;">${escapeHTML(displayName)}</strong>
            <span class="muted">(@${escapeHTML(cleanHandle)})</span>
          </div>
          <span class="tag original">${escapeHTML(displayStatus)}</span>
        </div>

        <div class="muted" style="font-size:0.8rem;">
          Password Status: <strong>${hasPassword ? "Set (Protected)" : "Not Set"}</strong>
          ${displayParent ? ` &bull; Parent Creator: <strong>@${escapeHTML(displayParent)}</strong>` : ""}
        </div>

        <!-- 1. Main Referral Link + Share -->
        <div style="width:100%;">
          <div class="muted" style="font-size:0.8rem; margin-bottom:4px;">Your Main Referral Link</div>
          <div class="ref-link-box">
            <input type="text" value="${escapeHTML(refLink)}" readonly />
            <button type="button" class="btn btn-small btn-primary" data-copy-ref="${escapeHTML(refLink)}">Copy</button>
            <a href="${escapeHTML(waShareUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-small">WhatsApp Share</a>
          </div>
        </div>

        <!-- 2. Product-Specific Referral Link Generator -->
        <div style="width:100%; background: var(--surface-2); padding:10px; border-radius:10px;">
          <div class="muted" style="font-size:0.8rem; margin-bottom:6px;"><strong>Product Link Generator</strong> (Kisi bhi product ka direct referral link banayein)</div>
          <div class="form-row-grid" style="margin-bottom:8px;">
            <select id="creatorProdLinkSelect">
              ${prodOptionsHtml || `<option value="">No products yet</option>`}
            </select>
            <button type="button" class="btn btn-small btn-primary" id="creatorCopyProdLinkBtn" data-copy-ref="${escapeHTML(firstProdLink)}">Copy Product Link</button>
          </div>
          <input type="text" id="creatorProdLinkOutput" value="${escapeHTML(firstProdLink)}" readonly style="width:100%; font-size:0.82rem;" />
        </div>

        <!-- 3. Earnings Overview -->
        <div class="creator-stats-grid" style="width:100%;">
          <div class="stat-box">
            <span class="muted">Total Earned</span>
            <strong>${money(totalEarned)}</strong>
          </div>
          <div class="stat-box">
            <span class="muted">Pending Payout</span>
            <strong>${money(pendingEarned)}</strong>
          </div>
          <div class="stat-box">
            <span class="muted">Paid Out</span>
            <strong>${money(paidEarned)}</strong>
          </div>
          <div class="stat-box">
            <span class="muted">Cancelled (Cut)</span>
            <strong>${cancelledOrders}</strong>
          </div>
        </div>

        <!-- 4. Referred Orders Tracker -->
        <div style="width:100%;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:8px;">
            <strong>Referred Orders (${ordersList.length})</strong>
            <div style="display:flex; gap:6px;">
              <button type="button" class="btn btn-small ${orderFilter === "all" ? "btn-primary" : ""}" data-creator-order-filter="all">All</button>
              <button type="button" class="btn btn-small ${orderFilter === "active" ? "btn-primary" : ""}" data-creator-order-filter="active">Active</button>
              <button type="button" class="btn btn-small ${orderFilter === "cancelled" ? "btn-primary" : ""}" data-creator-order-filter="cancelled">Cancelled</button>
            </div>
          </div>
          <div class="form-stack">
            ${filteredOrders.length ? filteredOrders.map(o => {
              const st = String(o.status || "pending").toLowerCase();
              const matchedComm = list.find(c => String(c.order_id || "") === String(o.id || ""));
              const commAmt = matchedComm ? Number(matchedComm.commission_amount || 0) : 0;
              return `
                <div class="list-item-box" style="flex-direction:column; align-items:flex-start; gap:4px;">
                  <div style="width:100%; display:flex; justify-content:space-between; gap:8px;">
                    <strong>${escapeHTML(o.order_number || "ORDER")} &bull; ${escapeHTML(o.product_name || "Product")}</strong>
                    <span>${money(o.amount)}</span>
                  </div>
                  <div class="muted" style="font-size:0.8rem;">
                    Status: <span class="tag ${st === "cancelled" ? "cancelled" : st === "delivered" ? "delivered" : ""}">${escapeHTML(st)}</span>
                    &bull; Your Comm.: <strong>${money(commAmt)}</strong>
                  </div>
                </div>
              `;
            }).join("") : `<p class="muted" style="font-size:0.85rem;">Is filter mein koi referred order nahi hai.</p>`}
          </div>
        </div>

        <!-- 5. Payout UPI & Change Password -->
        <div class="form-row-grid" style="width:100%;">
          <form id="creatorUpiForm" class="card" style="padding:10px; background:var(--surface-2); margin:0;">
            <div style="font-size:0.85rem; font-weight:700; margin-bottom:6px;">Payout UPI ID</div>
            <div style="display:flex; gap:6px;">
              <input type="text" name="upi_id" value="${escapeHTML(savedUpi)}" placeholder="e.g. rahul@okaxis" style="flex:1;" />
              <button type="submit" class="btn btn-small btn-primary">Save UPI</button>
            </div>
            <p id="creatorUpiMsg" class="message hidden" style="margin-top:6px;"></p>
          </form>

          <form id="creatorChangePwForm" class="card" style="padding:10px; background:var(--surface-2); margin:0;">
            <div style="font-size:0.85rem; font-weight:700; margin-bottom:6px;">Change Password</div>
            <div style="display:flex; gap:6px;">
              <input type="password" name="new_password" placeholder="New Password (min 4)" autocomplete="new-password" style="flex:1;" required />
              <button type="submit" class="btn btn-small btn-primary">Update</button>
            </div>
            <p id="creatorPwMsg" class="message hidden" style="margin-top:6px;"></p>
          </form>
        </div>
      </div>
    `;

    const prodSel = box.querySelector("#creatorProdLinkSelect");
    const prodOut = box.querySelector("#creatorProdLinkOutput");
    const prodCopyBtn = box.querySelector("#creatorCopyProdLinkBtn");
    prodSel?.addEventListener("change", () => {
      const nextLink = buildProductReferralLink(cleanHandle, prodSel.value);
      if (prodOut) prodOut.value = nextLink;
      if (prodCopyBtn) prodCopyBtn.dataset.copyRef = nextLink;
    });

    box.querySelectorAll("[data-creator-order-filter]").forEach(btn => {
      btn.addEventListener("click", () => {
        renderCreatorDashboardView({
          handle: cleanHandle,
          name: displayName,
          status: displayStatus,
          parentHandle: displayParent,
          passwordHash,
          orderFilter: btn.dataset.creatorOrderFilter || "all"
        });
      });
    });

    box.querySelector("#creatorUpiForm")?.addEventListener("submit", async ev => {
      ev.preventDefault();
      const upiMsg = box.querySelector("#creatorUpiMsg");
      const fdUpi = new FormData(ev.currentTarget);
      const upiVal = String(fdUpi.get("upi_id") || "").trim();
      saveCreatorUpi(cleanHandle, upiVal);
      try {
        await supabaseClient.from("creator_requests").update({ upi_id: upiVal }).ilike("handle", cleanHandle);
      } catch {}
      showMsg(upiMsg, "UPI ID save ho gayi!", false);
    });

    box.querySelector("#creatorChangePwForm")?.addEventListener("submit", async ev => {
      ev.preventDefault();
      const pwMsg = box.querySelector("#creatorPwMsg");
      const fdPw = new FormData(ev.currentTarget);
      const newPw = String(fdPw.get("new_password") || "");
      if (newPw.length < 4) {
        showMsg(pwMsg, "Password kam se kam 4 character ka rakhein.", true);
        return;
      }
      const newHash = hashPasswordSimple(newPw);
      saveCreatorCreds(cleanHandle, newHash);
      try {
        await supabaseClient.from("creator_requests").update({ password_hash: newHash }).ilike("handle", cleanHandle);
      } catch {}
      ev.currentTarget.reset();
      showMsg(pwMsg, "Naya password update ho gaya!", false);
    });
  }

  document.getElementById("logoutCreatorAccountBtn")?.addEventListener("click", () => {
    try { localStorage.removeItem(CREATOR_SESSION_KEY); } catch {}
    const box = document.getElementById("creatorDashboardBox");
    if (box) {
      box.innerHTML = "";
      box.classList.add("hidden");
    }
    const inp = document.getElementById("creatorLookupHandleInput");
    const pwInp = document.getElementById("creatorLookupPasswordInput");
    if (inp) inp.value = "";
    if (pwInp) pwInp.value = "";
  });

  document.getElementById("switchCreatorAccountBtn")?.addEventListener("click", () => {
    const inp = document.getElementById("creatorLookupHandleInput");
    const pwInp = document.getElementById("creatorLookupPasswordInput");
    if (inp) {
      inp.value = "";
      inp.focus();
    }
    if (pwInp) pwInp.value = "";
  });

  const creatorForm = document.getElementById("creatorForm");
  creatorForm?.addEventListener("submit", async e => {
    e.preventDefault();
    const msgEl = document.getElementById("creatorMessage");
    const fd = new FormData(creatorForm);
    const name = String(fd.get("name") || "").trim();
    const handle = normalizeHandle(fd.get("handle"));
    const rawPassword = String(fd.get("password") || "");
    const phone = String(fd.get("phone") || "").trim();

    if (!rawPassword || rawPassword.length < 4) {
      showMsg(msgEl, "Kripya kam se kam 4 character ka password banayein.", true);
      return;
    }

    const passwordHash = hashPasswordSimple(rawPassword);
    const parentHandle = normalizeHandle(fd.get("parent_handle") || "");
    const cleanParentHandle = parentHandle && parentHandle.toLowerCase() !== handle.toLowerCase()
      ? parentHandle
      : null;

    let { error } = await supabaseClient
      .from("creator_requests")
      .insert([{ name, handle, phone, parent_handle: cleanParentHandle, password_hash: passwordHash, status: "pending" }]);

    if (error && /column/i.test(error.message || "")) {
      const fallbackRes = await supabaseClient
        .from("creator_requests")
        .insert([{ name, handle, phone, parent_handle: cleanParentHandle, status: "pending" }]);
      if (fallbackRes.error && /column/i.test(fallbackRes.error.message || "")) {
        const minRes = await supabaseClient
          .from("creator_requests")
          .insert([{ name, handle, phone, status: "pending" }]);
        error = minRes.error;
      } else {
        error = fallbackRes.error;
      }
    }

    if (error) {
      showMsg(msgEl, "Error submitting: " + error.message, true);
      return;
    }

    saveCreatorCreds(handle, passwordHash);
    creatorForm.reset();
    const refLink = buildReferralLink(handle);
    if (msgEl) {
      msgEl.classList.remove("hidden", "error");
      msgEl.classList.add("success");
      msgEl.innerHTML = `Account &amp; Password ban gaya! Welcome <strong>${escapeHTML(name)}</strong> (@${escapeHTML(handle)}) — aapka Creator Dashboard neeche open ho gaya hai.<br/>Referral Link: <strong style="user-select:all;">${escapeHTML(refLink)}</strong> <button type="button" class="btn btn-small btn-primary" data-copy-ref="${escapeHTML(refLink)}" style="margin-left:6px;">Copy Link</button>`;
    }
    await renderCreatorDashboardView({
      handle,
      name,
      status: "pending",
      parentHandle: cleanParentHandle || "",
      passwordHash
    });
    document.getElementById("creatorDashboardCard")?.scrollIntoView({ behavior: "smooth" });
    fetchCreators();
  });

  const creatorLookupForm = document.getElementById("creatorLookupForm");
  creatorLookupForm?.addEventListener("submit", async e => {
    e.preventDefault();
    const msgEl = document.getElementById("creatorLookupMessage");
    msgEl?.classList.add("hidden");
    const fd = new FormData(creatorLookupForm);
    const handle = normalizeHandle(fd.get("handle"));
    const enteredPw = String(fd.get("password") || "");
    if (!handle) return;

    const savedSess = getSavedCreatorSession();
    const isSameSavedSession = savedSess && normalizeHandle(savedSess.handle).toLowerCase() === handle.toLowerCase();

    if (!isSameSavedSession) {
      const credsMap = getCreatorCredsMap();
      const localCred = credsMap[handle.toLowerCase()];
      let dbRow = null;
      try {
        const { data } = await supabaseClient
          .from("creator_requests")
          .select("*")
          .ilike("handle", handle)
          .maybeSingle();
        dbRow = data || null;
      } catch {}

      const expectedHash = localCred?.password_hash || dbRow?.password_hash || "";
      if (expectedHash) {
        if (!enteredPw) {
          showMsg(msgEl, "Is creator account ka password darj karein.", true);
          return;
        }
        if (hashPasswordSimple(enteredPw) !== expectedHash) {
          showMsg(msgEl, "Galat password! Kripya sahi password daalein.", true);
          return;
        }
      }
    }

    await renderCreatorDashboardView({ handle });
  });

  window.__openSavedCreatorIfAny = async () => {
    const saved = getSavedCreatorSession();
    if (saved?.handle) {
      await renderCreatorDashboardView(saved);
    }
  };

  // Admin Modal & Auth
  const modal = document.getElementById("adminModal");
  document.getElementById("closeAdmin")?.addEventListener("click", () => {
    modal?.classList.add("hidden");
  });
  document.getElementById("closeCreatorDetailModal")?.addEventListener("click", () => {
    document.getElementById("creatorDetailModal")?.classList.add("hidden");
  });

  const loginForm = document.getElementById("loginForm");
  loginForm?.addEventListener("submit", async e => {
    e.preventDefault();
    const errEl = document.getElementById("loginError");
    const fd = new FormData(loginForm);
    const email = String(fd.get("email") || "").trim();
    const password = String(fd.get("password") || "");

    const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error) {
      showMsg(errEl, error.message, true);
      return;
    }
    errEl?.classList.add("hidden");
    loginForm.reset();
    await refreshAdminState();
  });

  document.getElementById("logoutBtn")?.addEventListener("click", async () => {
    await supabaseClient.auth.signOut();
    await refreshAdminState();
  });

  document.querySelectorAll(".admin-tabs .tab-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".admin-tabs .tab-btn").forEach(b => b.classList.remove("active"));
      document.querySelectorAll(".admin-panel").forEach(p => p.classList.remove("active"));
      btn.classList.add("active");
      const targetId = btn.dataset.tab;
      if (targetId) {
        const panel = document.getElementById(targetId);
        panel?.classList.add("active");
        if (targetId === "tabCreators") fetchCreators();
        if (targetId === "tabOrders") fetchOrdersAndReports();
        if (targetId === "tabCommissions") fetchCommissions();
        if (targetId === "tabCancelReqs") fetchAdminCancelRequests();
      }
    });
  });

  document.getElementById("closeCustomerAccountModal")?.addEventListener("click", () => {
    document.getElementById("customerAccountModal")?.classList.add("hidden");
  });
  document.getElementById("closeProductCommissionModal")?.addEventListener("click", () => {
    document.getElementById("productCommissionModal")?.classList.add("hidden");
  });
  document.getElementById("closeProductGalleryModal")?.addEventListener("click", () => {
    document.getElementById("productGalleryModal")?.classList.add("hidden");
  });
  document.getElementById("productDetailModal")?.addEventListener("click", ev => {
    if (ev.target === ev.currentTarget) {
      ev.currentTarget.classList.add("hidden");
    }
  });
  document.getElementById("closeProductDetailModal")?.addEventListener("click", () => {
    document.getElementById("productDetailModal")?.classList.add("hidden");
  });

  document.getElementById("logoutCustomerAccountBtn")?.addEventListener("click", () => {
    try { localStorage.removeItem(CUSTOMER_ACCT_KEY); } catch {}
    document.getElementById("customerAccountSummary")?.classList.add("hidden");
    const listEl = document.getElementById("customerOrdersList");
    if (listEl) listEl.innerHTML = "";
    showMsg(document.getElementById("customerAccountMessage"), "Customer session logout ho gaya.", false);
    switchAccountModalTab("login");
  });

  document.getElementById("acctTabLogin")?.addEventListener("click", () => {
    document.getElementById("customerAccountMessage")?.classList.add("hidden");
    switchAccountModalTab("login");
  });
  document.getElementById("acctTabSignup")?.addEventListener("click", () => {
    document.getElementById("customerAccountMessage")?.classList.add("hidden");
    switchAccountModalTab("signup");
  });

  const customerLoginForm = document.getElementById("customerLoginForm");
  customerLoginForm?.addEventListener("submit", async e => {
    e.preventDefault();
    const msgEl = document.getElementById("customerAccountMessage");
    const fd = new FormData(customerLoginForm);
    const username = String(fd.get("username") || "").trim();
    const password = String(fd.get("password") || "");

    const res = await loginCustomerWithUsernamePassword(username, password);
    if (!res.ok) {
      showMsg(msgEl, res.message, true);
      return;
    }
    showMsg(msgEl, `Welcome @${res.account.username}! Aapke orders neeche load ho rahe hain.`, false);
    await renderLoggedInCustomerOrders(res.account);
  });

  const customerAccountForm = document.getElementById("customerAccountForm");
  customerAccountForm?.addEventListener("submit", async e => {
    e.preventDefault();
    const msgEl = document.getElementById("customerAccountMessage");
    try {
      const fd = new FormData(customerAccountForm);
      const username = String(fd.get("username") || "").trim();
      const password = String(fd.get("password") || "");
      const phone = String(fd.get("customer_phone") || "").trim();
      const rawRef = String(fd.get("bound_ref") || "").trim();
      const refInput = rawRef ? extractRefHandleFromInput(rawRef) : normalizeHandle(getActiveRefCode());
      const name = String(fd.get("customer_name") || username || "Customer").trim();

      const res = await saveOrUpdateCustomerCredentials({
        name,
        phone,
        username,
        password,
        boundRef: refInput
      });
      if (!res.ok) {
        showMsg(msgEl, res.message, true);
        return;
      }
      const syncNote = res.dbSynced ? "" : " (Local browser mein save hua — cloud table update pending)";
      showMsg(
        msgEl,
        `Account @${res.account.username} ban gaya!${syncNote} Ab aap bina Order ID ke apne orders dekh sakte hain.`,
        false
      );
      await renderLoggedInCustomerOrders(res.account);
    } catch (err) {
      showMsg(msgEl, "Account banate waqt error aaya: " + (err?.message || "Unknown error"), true);
    }
  });

  const quickCommissionForm = document.getElementById("quickCommissionForm");
  quickCommissionForm?.addEventListener("submit", async e => {
    e.preventDefault();
    const msgEl = document.getElementById("quickCommissionMessage");
    const fd = new FormData(quickCommissionForm);
    const prodId = fd.get("product_id");
    const payoutMode = String(fd.get("payout_mode") || "original_50_50");
    const commissionType = String(fd.get("commission_type") || "percent");
    const commissionValue = Number(fd.get("commission_value") || 0);
    const lifeCommType = String(fd.get("lifetime_commission_type") || "percent");
    const lifeCommValue = Math.max(0, Number(fd.get("lifetime_commission_value") ?? 0));

    setProductLifetimeOverride(prodId, lifeCommType, lifeCommValue);

    const { error } = await supabaseClient
      .from("products")
      .update({
        payout_mode: payoutMode,
        commission_type: commissionType,
        commission_value: payoutMode === "direct_link" ? 0 : commissionValue,
        parent_commission_type: String(fd.get("parent_commission_type") || "percent"),
        parent_commission_value: payoutMode === "direct_link" ? 0 : Math.max(0, Number(fd.get("parent_commission_value") || 0))
      })
      .eq("id", prodId);

    if (error) {
      showMsg(msgEl, "Update failed: " + error.message, true);
      return;
    }

    showMsg(msgEl, "Product commission updated!", false);
    await fetchProducts();
  });

  const productForm = document.getElementById("productForm");
  productForm?.addEventListener("submit", async e => {
    e.preventDefault();
    const msgEl = document.getElementById("productMessage");
    const fd = new FormData(productForm);
    const type = String(fd.get("type") || "original");
    const payoutMode = String(fd.get("payout_mode") || "original_50_50");
    const name = String(fd.get("name") || "").trim();
    const price = Number(fd.get("price") || 0);
    const sizesStr = String(fd.get("sizes") || "S, M, L, XL, Free Size").trim();
    const commissionType = String(fd.get("commission_type") || "percent");
    const commissionValue = Number(fd.get("commission_value") || 0);
    const category = String(fd.get("category") || "").trim();
    const description = String(fd.get("description") || "").trim();
    const link = String(fd.get("link") || "").trim();
    const customiseLink = String(fd.get("customise_link") || "").trim();
    const fileInputEl = productForm.querySelector('input[name="imageFile"]');
    const selectedFiles = fileInputEl?.files ? Array.from(fileInputEl.files).filter(f => f && f.size > 0) : [];

    try {
      const uploadedUrls = [];
      for (const f of selectedFiles) {
        const u = await uploadImageToStorage(f);
        if (u) uploadedUrls.push(u);
      }
      const imageUrl = uploadedUrls[0] || "";

      const lifeCommType = String(fd.get("lifetime_commission_type") || "percent");
      const lifeCommValue = payoutMode === "direct_link"
        ? 0
        : Math.max(0, Number(fd.get("lifetime_commission_value") ?? 5));

      const payload = {
        product_type: type,
        payout_mode: payoutMode,
        name,
        price,
        commission_type: commissionType,
        commission_value: payoutMode === "direct_link" ? 0 : commissionValue,
        parent_commission_type: String(fd.get("parent_commission_type") || "percent"),
        parent_commission_value: payoutMode === "direct_link" ? 0 : Math.max(0, Number(fd.get("parent_commission_value") || 0)),
        category,
        description,
        affiliate_link: link || null
      };
      if (imageUrl) payload.image_url = imageUrl;

      if (editingProductId) {
        const existingProd = products.find(item => String(item.id) === String(editingProductId));
        const prevImgs = existingProd ? getEffectiveProductImages(existingProd) : [];
        const finalGallery = uploadedUrls.length > 0
          ? Array.from(new Set([...uploadedUrls, ...prevImgs]))
          : prevImgs;
        if (!payload.image_url && finalGallery[0]) {
          payload.image_url = finalGallery[0];
        }

        const { error } = await supabaseClient
          .from("products")
          .update(payload)
          .eq("id", editingProductId);
        if (error) throw error;
        setProductLifetimeOverride(editingProductId, lifeCommType, lifeCommValue);
        setAdminProductUrl(editingProductId, link);
        setProductCustomiseLink(editingProductId, customiseLink);
        setProductSizes(editingProductId, sizesStr);
        setProductGalleryImages(editingProductId, finalGallery);
        editingProductId = null;
        const submitBtn = productForm.querySelector('button[type="submit"]');
        if (submitBtn) submitBtn.textContent = "Publish Product";
        showMsg(msgEl, `Product updated (${finalGallery.length} photo${finalGallery.length > 1 ? "s" : ""})!`, false);
      } else {
        const { data: insertedProd, error } = await supabaseClient
          .from("products")
          .insert([{ ...payload, image_url: imageUrl }])
          .select()
          .single();
        if (error) throw error;
        if (insertedProd?.id) {
          setProductLifetimeOverride(insertedProd.id, lifeCommType, lifeCommValue);
          setAdminProductUrl(insertedProd.id, link);
          setProductCustomiseLink(insertedProd.id, customiseLink);
          setProductSizes(insertedProd.id, sizesStr);
          if (uploadedUrls.length > 0) {
            setProductGalleryImages(insertedProd.id, uploadedUrls);
          }
        }
        showMsg(msgEl, `Product published live (${uploadedUrls.length || 1} photo${uploadedUrls.length > 1 ? "s" : ""})!`, false);
      }

      productForm.reset();
      const custWrapAfterReset = productForm.querySelector('#hulleCustomiseLinkWrap');
      if (custWrapAfterReset) custWrapAfterReset.style.display = "none";
      fetchProducts();
    } catch (err) {
      showMsg(msgEl, err.message || "Failed to save product", true);
    }
  });

  const bannerForm = document.getElementById("bannerForm");
  bannerForm?.addEventListener("submit", async e => {
    e.preventDefault();
    const msgEl = document.getElementById("bannerMessage");
    const fd = new FormData(bannerForm);
    const title = String(fd.get("title") || "").trim();
    const subtitle = String(fd.get("subtitle") || "").trim();
    const targetUrl = String(fd.get("target_url") || "").trim();
    const file = fd.get("bannerFile");

    try {
      if (!file || typeof file !== "object" || file.size <= 0) {
        throw new Error("Please choose a banner image.");
      }
      const imageUrl = await uploadImageToStorage(file);
      const { error } = await supabaseClient.from("banners").insert([{
        title,
        subtitle,
        target_url: targetUrl,
        image_url: imageUrl,
        is_active: true
      }]);
      if (error) throw error;
      bannerForm.reset();
      showMsg(msgEl, "Banner added!", false);
      fetchBanners();
    } catch (err) {
      showMsg(msgEl, err.message || "Failed to add banner", true);
    }
  });

  const categoryForm = document.getElementById("categoryForm");
  categoryForm?.addEventListener("submit", async e => {
    e.preventDefault();
    const msgEl = document.getElementById("categoryMessage");
    const fd = new FormData(categoryForm);
    const name = String(fd.get("name") || "").trim();
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

    const { error } = await supabaseClient
      .from("categories")
      .insert([{ name, slug: slug || `cat-${Date.now()}`, is_active: true }]);

    if (error) {
      showMsg(msgEl, error.message, true);
      return;
    }
    categoryForm.reset();
    showMsg(msgEl, "Category added!", false);
    fetchCategories();
  });

  const orderForm = document.getElementById("orderForm");
  orderForm?.addEventListener("submit", async e => {
    e.preventDefault();
    const msgEl = document.getElementById("orderMessage");
    const fd = new FormData(orderForm);
    const customerName = String(fd.get("customer_name") || "").trim();
    const customerPhone = String(fd.get("customer_phone") || "").trim();
    const amount = Number(fd.get("amount") || 0);
    const influencerHandle = normalizeHandle(fd.get("influencer_handle") || "");
    const orderNumber = "HUL-" + Date.now().toString().slice(-6);

    const { data: orderRow, error } = await supabaseClient
      .from("orders")
      .insert([{
        order_number: orderNumber,
        customer_name: customerName,
        customer_phone: customerPhone,
        amount,
        influencer_handle: influencerHandle || null,
        ref_code: influencerHandle || null,
        status: "confirmed"
      }])
      .select()
      .single();

    if (error) {
      showMsg(msgEl, error.message, true);
      return;
    }

    if (influencerHandle && orderRow?.id) {
      const rate = 10;
      const commAmount = Number(((amount * rate) / 100).toFixed(2));
      await supabaseClient.from("commissions").insert([{
        order_id: orderRow.id,
        influencer_handle: influencerHandle,
        ref_code: influencerHandle,
        commission_rate: rate,
        commission_amount: commAmount,
        payout_status: "unpaid"
      }]);
    }

    orderForm.reset();
    showMsg(msgEl, `Order ${orderNumber} recorded!`, false);
    fetchOrdersAndReports();
    fetchCommissions();
  });

  document.getElementById("refreshCreatorsBtn")?.addEventListener("click", fetchCreators);

  document.addEventListener("click", async e => {
    const target = e.target;
    if (!(target instanceof HTMLElement)) return;

    if (!target.closest(".hulle-corner-account-wrap")) {
      closeCornerMenu();
    }

    if (target.dataset.openOrder) openCustomerOrderModal(target.dataset.openOrder);
    if (target.dataset.quickCommBtn) {
      if (!isAdminLoggedIn) return;
      openQuickCommissionModal(target.dataset.quickCommBtn);
      return;
    }
    if (isAdminLoggedIn && !target.closest("a, button, input, select, textarea")) {
      const quickCard = target.closest("[data-quick-comm-card]");
      if (quickCard instanceof HTMLElement && quickCard.dataset.quickCommCard) {
        openQuickCommissionModal(quickCard.dataset.quickCommCard);
        return;
      }
    }
    if (!target.closest("[data-stop-bubble], button, a, input")) {
      const creatorCard = target.closest("[data-open-creator]");
      if (creatorCard instanceof HTMLElement && creatorCard.dataset.openCreator) {
        openCreatorDetailModal(creatorCard.dataset.openCreator);
        return;
      }
    }
    if (target.id === "receiptTrackJump") {
      document.getElementById("customerOrderModal")?.classList.add("hidden");
    }
    if (target.dataset.copyRef) {
      try {
        await navigator.clipboard.writeText(target.dataset.copyRef);
        const orig = target.textContent;
        target.textContent = "Copied!";
        setTimeout(() => { target.textContent = orig; }, 1500);
      } catch {}
    }
    if (target.dataset.approveCancelReq) {
      try {
        await resolveCancelRequestStatus(
          target.dataset.approveCancelReq,
          "approved",
          target.dataset.reqOrderId || ""
        );
      } catch (err) {
        console.error(err);
      }
      return;
    }
    if (target.dataset.dismissCancelReq) {
      await resolveCancelRequestStatus(target.dataset.dismissCancelReq, "dismissed", "");
      return;
    }
    if (target.dataset.customerCancel) {
      try {
        await cancelOrderAndCommission(target.dataset.customerCancel);
        const resultEl = document.getElementById("trackedOrderResult");
        if (resultEl) {
          resultEl.innerHTML = `<p class="message">Order cancelled successfully. Linked creator commission has been automatically cut.</p>`;
        }
      } catch (err) {
        showMsg(document.getElementById("trackOrderMessage"), err.message, true);
      }
    }
    if (target.dataset.deleteBanner) deleteBanner(target.dataset.deleteBanner);
    if (target.dataset.deleteCategory) deleteCategory(target.dataset.deleteCategory);
    if (target.dataset.editProduct) startEditProduct(target.dataset.editProduct);
    if (target.dataset.deleteProduct) deleteProduct(target.dataset.deleteProduct);
    const deleteCreatorBtn = target.closest("[data-delete-creator]");
    if (deleteCreatorBtn instanceof HTMLElement && deleteCreatorBtn.dataset.deleteCreator) {
      deleteCreator(deleteCreatorBtn.dataset.deleteCreator);
      return;
    }
    const creatorStatusBtn = target.closest("[data-creator-status]");
    if (creatorStatusBtn instanceof HTMLElement && creatorStatusBtn.dataset.creatorStatus) {
      updateCreatorStatus(
        creatorStatusBtn.dataset.creatorStatus,
        creatorStatusBtn.dataset.status || "approved"
      );
      return;
    }
    const orderStatusBtn = target.closest("[data-order-status]");
    if (orderStatusBtn instanceof HTMLElement && orderStatusBtn.dataset.orderStatus) {
      updateOrderStatus(
        orderStatusBtn.dataset.orderStatus,
        orderStatusBtn.dataset.status || "confirmed"
      );
      return;
    }
    if (target.dataset.togglePayout) {
      updateCommissionPayout(target.dataset.togglePayout, target.dataset.nextPayout || "paid");
      return;
    }
        const tabBtn = target.closest("[data-tab]");
        if (tabBtn instanceof HTMLElement && tabBtn.dataset.tab) {
          document.querySelectorAll(".admin-tabs .tab-btn").forEach(b => b.classList.remove("active"));
          document.querySelectorAll(".admin-panel").forEach(p => p.classList.remove("active"));
          tabBtn.classList.add("active");
          const tId = tabBtn.dataset.tab;
          document.getElementById(tId)?.classList.add("active");
          if (tId === "tabCreators") fetchCreators();
          if (tId === "tabOrders") fetchOrdersAndReports();
          if (tId === "tabCommissions") fetchCommissions();
          if (tId === "tabCustomers") renderCustomersSummary();
          if (tId === "tabCancelReqs") fetchAdminCancelRequests();
          return;
        }
        if (!target.closest("a, button, input, select, textarea, [data-open-order], [data-open-gallery], [data-quick-comm-btn]")) {
      const detailTrigger = target.closest("[data-open-detail], .product-card");
      if (detailTrigger instanceof HTMLElement) {
        const pid = detailTrigger.dataset.openDetail || detailTrigger.dataset.quickCommCard;
        if (pid) {
          openProductDetailModal(pid);
          return;
        }
      }
    }
  });
}

activeGridCols = getSavedGridCols();
applyProductGridCols(activeGridCols);
captureReferralFromURL();
setupEvents();
syncInitialSessionState();
fetchBanners();
fetchCategories();
fetchProducts();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}
