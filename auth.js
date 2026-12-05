/**
 * ============================================================================
 * mahadewa.id - Authentication & Access Control Script
 * Cab. Palopo
 * ============================================================================
 */

const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbzU0F715356lw2g1_5X8RW9so1GSE3QVNzO4CTrgl366pHXAd_5umSI-IYOPsTgdgIkvw/exec";

let currentUser = null;

// Helper pengecekan nilai boolean / string "YA"
function hasMenuAccess(val) {
  if (typeof val === "boolean") return val;
  if (typeof val === "string") {
    const v = val.trim().toUpperCase();
    return v === "YA" || v === "TRUE" || v === "1";
  }
  return false;
}

// ----------------------------------------------------------------------------
// 1. CEK AUTENTIKASI, PROTEKSI HALAMAN & KONTROL MENU NAVIGASI
// ----------------------------------------------------------------------------
function checkAuthAndRenderNav() {
  const session = localStorage.getItem("mahadewa_user");
  const currentPath = window.location.pathname.toLowerCase();

  const isLoginPage = currentPath.endsWith("index.html") || currentPath === "/" || currentPath.endsWith("/");

  if (!session) {
    if (!isLoginPage) {
      window.location.href = "index.html";
    }
    return null;
  }

  try {
    currentUser = JSON.parse(session);
  } catch (e) {
    console.error("Sesi corrupt, menghapus data...");
    localStorage.removeItem("mahadewa_user");
    if (!isLoginPage) {
      window.location.href = "index.html";
    }
    return null;
  }

  if (!isLoginPage) {
    // Validasi apakah user punya hak akses ke halaman yang sedang dibuka
    if (!validatePagePermission(currentUser, currentPath)) {
      alert("Akses Ditolak! Anda tidak memiliki izin untuk membuka halaman ini.");
      window.location.href = getFirstAllowedPage(currentUser);
      return null;
    }

    // Render visibilitas menu desktop & mobile
    applyNavVisibility(currentUser);

    // Sinkronisasi hak akses terbaru dari Spreadsheet secara background
    if (currentUser && currentUser.username) {
      syncUserPermissions(currentUser.username);
    }
  }

  return currentUser;
}

// Validasi izin akses halaman saat ini
function validatePagePermission(user, path) {
  if (!user) return false;
  const isAdmin = (user.role || "").toUpperCase() === "ADMIN";
  if (isAdmin) return true;

  const akses = user.akses || {};

  if (path.includes("admin_user")) return false;
  if (path.includes("penjualan")) return hasMenuAccess(akses.penjualan);
  if (path.includes("promotor")) return hasMenuAccess(akses.promotor);
  if (path.includes("keuangan")) return hasMenuAccess(akses.keuanganMtk) || hasMenuAccess(akses.keuanganService);
  if (path.includes("siplah")) return hasMenuAccess(akses.siplah);
  if (path.includes("kebersihan")) return hasMenuAccess(akses.kebersihan);
  if (path.includes("lpj_kegiatan")) return hasMenuAccess(akses.lpjKegiatan);
  if (path.includes("absensi")) {
    // Jika absensiStaff diset false secara eksplisit oleh admin, tolak; jika undefined/true, izinkan
    return akses.absensiStaff === undefined ? true : hasMenuAccess(akses.absensiStaff);
  }

  return true;
}

// Mendapatkan halaman pertama yang diizinkan untuk user
function getFirstAllowedPage(user) {
  if (!user) return "index.html";
  const isAdmin = (user.role || "").toUpperCase() === "ADMIN";
  if (isAdmin) return "absensi.html";

  const akses = user.akses || {};
  if (akses.absensiStaff === undefined || hasMenuAccess(akses.absensiStaff)) return "absensi.html";
  if (hasMenuAccess(akses.kebersihan)) return "kebersihan.html";
  if (hasMenuAccess(akses.penjualan)) return "penjualan.html";
  if (hasMenuAccess(akses.promotor)) return "promotor.html";
  if (hasMenuAccess(akses.keuanganMtk) || hasMenuAccess(akses.keuanganService)) return "keuangan.html";
  if (hasMenuAccess(akses.siplah)) return "siplah.html";
  if (hasMenuAccess(akses.lpjKegiatan)) return "lpj_kegiatan.html";

  return "absensi.html";
}

// Sinkronisasi hak akses terbaru dari server agar perubahan admin langsung efek tanpa harus relogin
function syncUserPermissions(username) {
  const cbName = "cb_sync_perm_" + Math.floor(Math.random() * 100000);
  window[cbName] = function(res) {
    delete window[cbName];
    if (script.parentNode) script.parentNode.removeChild(script);

    if (res && res.success && res.data) {
      const found = res.data.find(u => String(u.username || "").trim().toLowerCase() === String(username).trim().toLowerCase());
      if (found && currentUser) {
        currentUser.nama = found.nama || currentUser.nama;
        currentUser.devisi = found.devisi || currentUser.devisi;
        currentUser.role = found.role || currentUser.role;
        currentUser.akses = found.akses || currentUser.akses;
        localStorage.setItem("mahadewa_user", JSON.stringify(currentUser));
        applyNavVisibility(currentUser);
      }
    }
  };

  const script = document.createElement("script");
  script.src = `${SCRIPT_URL}?action=getAkunList&callback=${cbName}&ts=${new Date().getTime()}`;
  script.onerror = function() {
    delete window[cbName];
    if (script.parentNode) script.parentNode.removeChild(script);
  };
  document.body.appendChild(script);
}

// Menerapkan tampilan menu berdasarkan role & hak akses user (Desktop & Mobile)
function applyNavVisibility(user) {
  if (!user) return;

  const isUserAdmin = (user.role || "").toUpperCase() === "ADMIN";
  const akses = user.akses || {};

  const accAbsensi = isUserAdmin || (akses.absensiStaff === undefined ? true : hasMenuAccess(akses.absensiStaff));
  const accKebersihan = isUserAdmin || hasMenuAccess(akses.kebersihan);
  const accPenjualan = isUserAdmin || hasMenuAccess(akses.penjualan);
  const accPromotor = isUserAdmin || hasMenuAccess(akses.promotor);
  const accKeuangan = isUserAdmin || hasMenuAccess(akses.keuanganMtk) || hasMenuAccess(akses.keuanganService);
  const accSiplah = isUserAdmin || hasMenuAccess(akses.siplah);
  const accLpj = isUserAdmin || hasMenuAccess(akses.lpjKegiatan);

  const navMap = [
    { desk: "nav-absensi", mob: "nav-absensi-mb", allow: accAbsensi },
    { desk: "nav-kebersihan", mob: "nav-kebersihan-mb", allow: accKebersihan },
    { desk: "nav-penjualan", mob: "nav-penjualan-mb", allow: accPenjualan },
    { desk: "nav-promotor", mob: "nav-promotor-mb", allow: accPromotor },
    { desk: "nav-keuangan", mob: "nav-keuangan-mb", allow: accKeuangan },
    { desk: "nav-siplah", mob: "nav-siplah-mb", allow: accSiplah },
    { desk: "nav-lpj", mob: "nav-lpj-mb", allow: accLpj },
    { desk: "nav-admin-users", mob: "nav-admin-users-mb", allow: isUserAdmin }
  ];

  const currentFile = window.location.pathname.split("/").pop().toLowerCase();

  navMap.forEach(item => {
    const elDesk = document.getElementById(item.desk);
    const elMob = document.getElementById(item.mob);

    if (elDesk) {
      elDesk.style.display = item.allow ? "flex" : "none";
      const href = (elDesk.getAttribute("href") || "").toLowerCase();
      if (href && currentFile === href) elDesk.classList.add("active");
    }

    if (elMob) {
      elMob.style.display = item.allow ? "inline-block" : "none";
      const href = (elMob.getAttribute("href") || "").toLowerCase();
      if (href && currentFile === href) {
        elMob.classList.add("active");
        // Auto scroll menu mobile agar tab aktif terlihat di tengah
        setTimeout(() => {
          elMob.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
        }, 150);
      }
    }
  });
}

// ----------------------------------------------------------------------------
// 3. UTILITAS LOGOUT & PROFIL
// ----------------------------------------------------------------------------
function handleLogout() {
  localStorage.removeItem("mahadewa_user");
  window.location.href = "index.html";
}
