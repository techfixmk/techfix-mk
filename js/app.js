const _u = ["qqmarecki", "gmail.com"].join("@");
const FORM_POST_URL = "https://formsubmit.co/" + _u;

const DEFAULT_PASS_CODES = [97, 100, 109, 105, 110, 49, 50, 51];
const AUTH_STORAGE_KEY = "techfix_staff_auth_v3";
const LOCKOUT_STORAGE_KEY = "techfix_staff_lockout";
const STORAGE_KEY = "techfix_bookings_v4";

const BLOCKED_DEVICE_REGEX = /\b(iphone|ipad|smartphone|smartfon|telefon|mobile\s*phone|cell\s*phone|galaxy\s*s\d+|galaxy\s*a\d+|galaxy\s*note|galaxy\s*z|redmi|poco|oneplus|xiaomi|huawei\s*p\d+|pixel\s*\d+|xperia|nokia|motorola|moto\s*g|oppo|realme|vivo|honor\s*\d+)\b/i;

function isBlockedMobileDevice(text) {
  return BLOCKED_DEVICE_REGEX.test(String(text || ""));
}

function computeVerifier(password, salt) {
  const input = String(salt) + ":" + String(password);
  let h1 = 0x811c9dc5;
  let h2 = 5381;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 = ((h2 << 5) + h2) ^ c;
  }
  return (h1 >>> 0).toString(16).padStart(8, "0") + "-" + (h2 >>> 0).toString(16).padStart(8, "0");
}

function getDefaultPasswordString() {
  return String.fromCharCode.apply(null, DEFAULT_PASS_CODES);
}

function getAuthRecord() {
  localStorage.removeItem("techfix_staff_pass_hash");
  localStorage.removeItem("techfix_staff_auth_v2");

  const stored = localStorage.getItem(AUTH_STORAGE_KEY);
  if (stored) {
    try {
      const parsed = JSON.parse(stored);
      if (parsed && parsed.salt && parsed.verifier) return parsed;
    } catch (e) {}
  }
  const defaultSalt = "tfmk-salford-m6";
  return {
    salt: defaultSalt,
    verifier: computeVerifier(getDefaultPasswordString(), defaultSalt)
  };
}

function getLockoutState() {
  try {
    return JSON.parse(sessionStorage.getItem(LOCKOUT_STORAGE_KEY)) || { attempts: 0, lockedUntil: 0 };
  } catch (e) {
    return { attempts: 0, lockedUntil: 0 };
  }
}

function setLockoutState(state) {
  sessionStorage.setItem(LOCKOUT_STORAGE_KEY, JSON.stringify(state));
}

function switchTab(tabName) {
  document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
  document.getElementById('tab-' + tabName).classList.add('active');

  document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));
  document.getElementById('btn-' + tabName).classList.add('active');

  if (tabName === 'admin') renderBookings();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function getBookings() {
  localStorage.removeItem('techfix_bookings');
  localStorage.removeItem('techfix_bookings_v2');
  localStorage.removeItem('techfix_bookings_v3');

  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) {
    const parsed = JSON.parse(stored);
    return parsed.filter(item => !isBlockedMobileDevice(item.deviceType) && !isBlockedMobileDevice(item.model));
  }

  const demo = [{
    id: 'TF-8412',
    name: 'Sarah Jenkins',
    email: 'sarah.j@example.co.uk',
    phone: '07700 900412',
    deviceType: 'Small Kitchen Appliance (Coffee Machine / Air Fryer / Microwave)',
    model: "De'Longhi Magnifica S",
    date: '2026-12-23',
    issue: 'Water pump humming but no espresso flow through group head.',
    status: 'In Progress'
  }];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(demo));
  return demo;
}

function saveBookings(list) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

const repairForm = document.getElementById('repairForm');
repairForm.action = FORM_POST_URL;

const dateInput = document.getElementById('custDate');
if (dateInput) {
  dateInput.min = new Date().toISOString().split('T')[0];
}

repairForm.addEventListener('submit', function (e) {
  const errEl = document.getElementById('bookingError');
  const successEl = document.getElementById('bookingSuccess');
  errEl.classList.add('hidden');
  successEl.classList.add('hidden');

  const name = document.getElementById('custName').value.trim();
  const email = document.getElementById('custEmail').value.trim();
  const phone = document.getElementById('custPhone').value.trim();
  const deviceType = document.getElementById('custCategory').value;
  const model = document.getElementById('custModel').value.trim();
  const date = document.getElementById('custDate').value;
  const issue = document.getElementById('custIssue').value.trim();

  if (isBlockedMobileDevice(model) || isBlockedMobileDevice(issue) || isBlockedMobileDevice(deviceType)) {
    e.preventDefault();
    errEl.textContent = 'NOTICE: TechFix.MK does not repair mobile phones or tablets. Please enter a small appliance (AGD), laptop, console, or home electronic device.';
    errEl.classList.remove('hidden');
    return;
  }

  const btn = document.getElementById('submitBtn');
  const refId = 'TF-' + Math.floor(1000 + Math.random() * 9000);

  document.getElementById('hiddenSubject').value = `New TechFix.MK Booking [${refId}] - ${model}`;
  document.getElementById('hiddenRefField').value = refId;

  const booking = {
    id: refId,
    name: name,
    email: email,
    phone: phone,
    deviceType: deviceType,
    model: model,
    date: date,
    issue: issue,
    status: 'Pending'
  };
  const bookings = getBookings();
  bookings.unshift(booking);
  saveBookings(bookings);

  const mailSubject = encodeURIComponent(`TechFix.MK Repair Booking [${refId}] - ${model}`);
  const mailBody = encodeURIComponent(
    `Reference ID: ${refId}\n` +
    `Customer Name: ${name}\n` +
    `Customer Email: ${email}\n` +
    `Phone Number: ${phone}\n` +
    `Category: ${deviceType}\n` +
    `Brand & Model: ${model}\n` +
    `Preferred Date: ${date}\n\n` +
    `Fault Description:\n${issue}`
  );
  document.getElementById('mailtoFallbackLink').href = `mailto:${_u}?subject=${mailSubject}&body=${mailBody}`;

  btn.disabled = true;
  btn.textContent = 'DISPATCHING TO TECHFIX.MK...';

  setTimeout(() => {
    document.getElementById('refCode').textContent = refId;
    successEl.classList.remove('hidden');
    repairForm.reset();
    btn.disabled = false;
    btn.textContent = 'DISPATCH REPAIR BOOKING →';
  }, 400);
});

function handleAdminLogin(e) {
  e.preventDefault();
  const errEl = document.getElementById('loginError');
  const passInput = document.getElementById('adminPass');

  const lockState = getLockoutState();
  const now = Date.now();
  if (lockState.lockedUntil > now) {
    const secs = Math.ceil((lockState.lockedUntil - now) / 1000);
    errEl.textContent = `LOCKED: TOO MANY FAILED ATTEMPTS. TRY AGAIN IN ${secs}S.`;
    errEl.classList.remove('hidden');
    return;
  }

  const record = getAuthRecord();
  const enteredVerifier = computeVerifier(passInput.value, record.salt);

  if (enteredVerifier === record.verifier) {
    setLockoutState({ attempts: 0, lockedUntil: 0 });
    sessionStorage.setItem('techfix_admin', '1');
    errEl.classList.add('hidden');
    document.getElementById('adminLoginBox').classList.add('hidden');
    document.getElementById('adminDashboard').classList.remove('hidden');
    passInput.value = '';
    renderBookings();
  } else {
    const nextAttempts = lockState.attempts + 1;
    if (nextAttempts >= 5) {
      setLockoutState({ attempts: 0, lockedUntil: Date.now() + 60000 });
      errEl.textContent = 'ACCESS LOCKED FOR 60 SECONDS DUE TO FAILED ATTEMPTS.';
    } else {
      setLockoutState({ attempts: nextAttempts, lockedUntil: 0 });
      errEl.textContent = `ACCESS DENIED. INVALID CREDENTIALS (${5 - nextAttempts} ATTEMPTS REMAINING).`;
    }
    passInput.value = '';
    errEl.classList.remove('hidden');
  }
}

function togglePasswordModal() {
  const panel = document.getElementById('passwordChangePanel');
  const msg = document.getElementById('passChangeMsg');
  msg.classList.add('hidden');
  panel.classList.toggle('hidden');
}

function handleChangePassword(e) {
  e.preventDefault();
  const currentPass = document.getElementById('currentPassInput').value;
  const newPass = document.getElementById('newPassInput').value;
  const confirmPass = document.getElementById('confirmPassInput').value;
  const msgEl = document.getElementById('passChangeMsg');

  msgEl.classList.remove('hidden', 'error-text', 'success-text');

  const record = getAuthRecord();
  const currentVerifier = computeVerifier(currentPass, record.salt);
  if (currentVerifier !== record.verifier) {
    msgEl.textContent = 'ERROR: CURRENT PASSWORD IS INCORRECT.';
    msgEl.classList.add('error-text');
    return;
  }

  if (newPass.length < 8) {
    msgEl.textContent = 'ERROR: NEW PASSWORD MUST BE AT LEAST 8 CHARACTERS.';
    msgEl.classList.add('error-text');
    return;
  }

  if (newPass !== confirmPass) {
    msgEl.textContent = 'ERROR: NEW PASSWORDS DO NOT MATCH.';
    msgEl.classList.add('error-text');
    return;
  }

  const newSalt = "tfmk-" + Math.random().toString(36).substring(2, 12) + "-" + Date.now().toString(36);
  const newVerifier = computeVerifier(newPass, newSalt);

  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({
    salt: newSalt,
    verifier: newVerifier
  }));

  e.target.reset();
  msgEl.textContent = 'SUCCESS: STAFF PASSWORD UPDATED. USE YOUR NEW PASSWORD NEXT LOGIN.';
  msgEl.classList.add('success-text');
}

function logoutAdmin() {
  sessionStorage.removeItem('techfix_admin');
  document.getElementById('adminPass').value = '';
  document.getElementById('passwordChangePanel').classList.add('hidden');
  document.getElementById('adminDashboard').classList.add('hidden');
  document.getElementById('adminLoginBox').classList.remove('hidden');
}

function renderBookings() {
  if (sessionStorage.getItem('techfix_admin') !== '1') return;
  document.getElementById('adminLoginBox').classList.add('hidden');
  document.getElementById('adminDashboard').classList.remove('hidden');

  const bookings = getBookings();
  const tbody = document.getElementById('bookingsTableBody');
  tbody.innerHTML = '';

  document.getElementById('statTotal').textContent = bookings.length;
  document.getElementById('statPending').textContent = bookings.filter(b => b.status === 'Pending').length;
  document.getElementById('statProgress').textContent = bookings.filter(b => b.status === 'In Progress').length;
  document.getElementById('statDone').textContent = bookings.filter(b => b.status === 'Completed').length;

  bookings.forEach((b, index) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${b.id}</strong></td>
      <td>
        <div><strong>${escapeHtml(b.name)}</strong></div>
        <div style="color:#4b5563;font-size:0.8rem;">${escapeHtml(b.email)}</div>
        <div style="color:#4b5563;font-size:0.8rem;">${escapeHtml(b.phone)}</div>
      </td>
      <td>
        <div><strong>${escapeHtml(b.model)}</strong></div>
        <div style="color:#ff5500;font-size:0.78rem;font-weight:700;">${escapeHtml(b.deviceType)}</div>
      </td>
      <td style="max-width:240px;">${escapeHtml(b.issue)}</td>
      <td>${escapeHtml(b.date)}</td>
      <td>
        <select class="status-select" onchange="updateStatus(${index}, this.value)">
          <option value="Pending" ${b.status === 'Pending' ? 'selected' : ''}>Pending</option>
          <option value="In Progress" ${b.status === 'In Progress' ? 'selected' : ''}>In Progress</option>
          <option value="Completed" ${b.status === 'Completed' ? 'selected' : ''}>Completed</option>
        </select>
      </td>
      <td>
        <button class="del-btn" onclick="deleteBooking(${index})">DELETE</button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function updateStatus(index, newStatus) {
  const bookings = getBookings();
  bookings[index].status = newStatus;
  saveBookings(bookings);
  renderBookings();
}

function deleteBooking(index) {
  const bookings = getBookings();
  bookings.splice(index, 1);
  saveBookings(bookings);
  renderBookings();
}

function exportCSV() {
  const bookings = getBookings();
  const headers = ['Ref ID,Name,Email,Phone,Category,Model,Date,Status,Issue'];
  const rows = bookings.map(b =>
    [
      b.id,
      `"${b.name.replace(/"/g, '""')}"`,
      b.email,
      b.phone,
      `"${b.deviceType.replace(/"/g, '""')}"`,
      `"${b.model.replace(/"/g, '""')}"`,
      b.date,
      b.status,
      `"${b.issue.replace(/"/g, '""')}"`
    ].join(',')
  );
  const blob = new Blob([headers.concat(rows).join('\n')], { type: 'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'TechFix_MK_Bookings.csv';
  a.click();
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
