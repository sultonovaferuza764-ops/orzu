const USERS_KEY = 'orzu-users';
const CURRENT_USER_KEY = 'orzu-current-user';
const THEMES = ['lavender', 'peach', 'mint', 'sky'];
const DEFAULT_AVATAR = `data:image/svg+xml,${encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <rect width="120" height="120" rx="60" fill="#f0edf8"/>
      <circle cx="60" cy="45" r="21" fill="#c6bbdf"/>
      <path d="M22 112c3-24 18-37 38-37s35 13 38 37" fill="#c6bbdf"/>
    </svg>
`)}`;

const authView = document.querySelector('#authView');
const profileView = document.querySelector('#profileView');
const authForm = document.querySelector('#authForm');
const nameField = document.querySelector('#nameField');
const phoneField = document.querySelector('#phoneField');
const nameInput = document.querySelector('#name');
const phoneInput = document.querySelector('#phone');
const emailInput = document.querySelector('#email');
const passwordInput = document.querySelector('#password');
const formMessage = document.querySelector('#formMessage');
const profileMessage = document.querySelector('#profileMessage');
const submitButton = document.querySelector('#submitButton');
const registerTab = document.querySelector('#registerTab');
const loginTab = document.querySelector('#loginTab');
const avatarInput = document.querySelector('#avatarInput');

let authMode = 'register';

function readUsers() {
    try {
        const users = JSON.parse(localStorage.getItem(USERS_KEY) || '{}');
        return users && typeof users === 'object' && !Array.isArray(users) ? users : {};
    } catch (error) {
        throw new Error('Saqlangan hisoblarni o\'qib bo\'lmadi. Brauzer xotirasini tekshiring.');
    }
}

function readCurrentUser() {
    const email = localStorage.getItem(CURRENT_USER_KEY);
    if (!email) return null;
    const users = readUsers();
    return users[email] ? { email, ...users[email] } : null;
}

function setAuthMode(mode) {
    authMode = mode;
    const isRegister = mode === 'register';
    nameField.hidden = !isRegister;
    phoneField.hidden = !isRegister;
    nameInput.required = isRegister;
    phoneInput.required = isRegister;
    nameInput.autocomplete = isRegister ? 'name' : 'off';
    passwordInput.autocomplete = isRegister ? 'new-password' : 'current-password';
    passwordInput.placeholder = isRegister ? 'Kamida 6 ta belgi' : 'Parolingizni kiriting';
    submitButton.innerHTML = isRegister
        ? 'Profilimni yaratish <span aria-hidden="true">→</span>'
        : 'Profilimga kirish <span aria-hidden="true">→</span>';
    registerTab.classList.toggle('is-active', isRegister);
    loginTab.classList.toggle('is-active', !isRegister);
    registerTab.setAttribute('aria-selected', String(isRegister));
    loginTab.setAttribute('aria-selected', String(!isRegister));
    formMessage.textContent = '';
}

function showProfile(user) {
    authView.hidden = true;
    profileView.hidden = false;
    profileMessage.textContent = '';
    document.querySelector('#profileName').textContent = user.name;
    document.querySelector('#profileEmail').textContent = user.email;
    document.querySelector('#profilePhone').textContent = user.phone || 'Kiritilmagan';
    document.querySelector('#profileAvatar').src = user.avatar || DEFAULT_AVATAR;

    const theme = THEMES.includes(user.theme) ? user.theme : 'lavender';
    document.querySelector('#profileCover').className = `cover cover-${theme}`;
    document.querySelectorAll('.theme-option').forEach((option) => {
        const isSelected = option.dataset.theme === theme;
        option.classList.toggle('is-selected', isSelected);
        option.setAttribute('aria-pressed', String(isSelected));
    });
}

function saveUsers(users) {
    try {
        localStorage.setItem(USERS_KEY, JSON.stringify(users));
    } catch (error) {
        throw new Error('Ma\'lumotlarni saqlab bo\'lmadi. Brauzer xotirasida joy borligini tekshiring.');
    }
}

async function hashPassword(password, salt) {
    if (!window.crypto || !window.crypto.subtle) {
        throw new Error('Parolni xavfsiz tekshirish uchun sahifani HTTPS orqali oching yoki zamonaviy brauzerdan foydalaning.');
    }
    const encoded = new TextEncoder().encode(`${salt}:${password}`);
    const digest = await window.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function createSalt() {
    const bytes = new Uint8Array(16);
    window.crypto.getRandomValues(bytes);
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

registerTab.addEventListener('click', () => setAuthMode('register'));
loginTab.addEventListener('click', () => setAuthMode('login'));

authForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    formMessage.textContent = '';

    if (!authForm.reportValidity()) return;

    const email = emailInput.value.trim().toLowerCase();
    const password = passwordInput.value;

    if (!email.endsWith('@gmail.com')) {
        formMessage.textContent = 'Iltimos, Gmail manzilingizni kiriting (@gmail.com).';
        emailInput.focus();
        return;
    }

    if (password.length < 6) {
        formMessage.textContent = 'Parol kamida 6 ta belgidan iborat bo\'lishi kerak.';
        passwordInput.focus();
        return;
    }

    try {
        const users = readUsers();
        if (authMode === 'register') {
            if (users[email]) {
                formMessage.textContent = 'Bu Gmail bilan hisob mavjud. Kirish bo\'limidan foydalaning.';
                return;
            }

            const name = nameInput.value.trim();
            if (name.length < 2) {
                formMessage.textContent = 'Ism kamida 2 ta belgidan iborat bo\'lsin.';
                nameInput.focus();
                return;
            }

            const salt = createSalt();
            const user = {
                name,
                phone: phoneInput.value.trim(),
                passwordSalt: salt,
                passwordHash: await hashPassword(password, salt),
                avatar: '',
                theme: 'lavender'
            };

            users[email] = user;
            saveUsers(users);
            localStorage.setItem(CURRENT_USER_KEY, email);
            showProfile({ ...user, email });
        } else {
            const user = users[email];
            if (!user || !user.passwordSalt || !user.passwordHash
                || await hashPassword(password, user.passwordSalt) !== user.passwordHash) {
                formMessage.textContent = 'Gmail yoki parol noto\'g\'ri.';
                return;
            }

            localStorage.setItem(CURRENT_USER_KEY, email);
            showProfile({ ...user, email });
        }
    } catch (error) {
        formMessage.textContent = error.message || 'Hisob ma\'lumotlarini saqlashda xatolik yuz berdi.';
    }
});

document.querySelector('#logoutButton').addEventListener('click', () => {
    localStorage.removeItem(CURRENT_USER_KEY);
    profileView.hidden = true;
    authView.hidden = false;
    authForm.reset();
    setAuthMode('login');
});

avatarInput.addEventListener('change', () => {
    const file = avatarInput.files && avatarInput.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
        formMessage.textContent = 'Profil rasmi uchun rasm faylini tanlang.';
        return;
    }

    const image = new Image();
    const reader = new FileReader();
    reader.addEventListener('load', () => {
        image.src = reader.result;
    });
    image.addEventListener('load', () => {
        const canvas = document.createElement('canvas');
        const maxSize = 512;
        const scale = Math.min(1, maxSize / Math.max(image.naturalWidth, image.naturalHeight));
        canvas.width = Math.round(image.naturalWidth * scale);
        canvas.height = Math.round(image.naturalHeight * scale);
        canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
        const avatar = canvas.toDataURL('image/jpeg', 0.82);

        try {
            const email = localStorage.getItem(CURRENT_USER_KEY);
            const users = readUsers();
            users[email].avatar = avatar;
            saveUsers(users);
            document.querySelector('#profileAvatar').src = avatar;
        } catch (error) {
            profileMessage.textContent = error.message || 'Rasmni saqlashda xatolik yuz berdi.';
        }
    });
    reader.addEventListener('error', () => {
        formMessage.textContent = 'Rasm faylini o\'qib bo\'lmadi.';
    });
    image.addEventListener('error', () => {
        formMessage.textContent = 'Tanlangan rasmni ochib bo\'lmadi.';
    });
    reader.readAsDataURL(file);
});

document.querySelectorAll('.theme-option').forEach((option) => {
    option.addEventListener('click', () => {
        const theme = option.dataset.theme;
        try {
            const email = localStorage.getItem(CURRENT_USER_KEY);
            const users = readUsers();
            users[email].theme = theme;
            saveUsers(users);
            showProfile({ ...users[email], email });
        } catch (error) {
            profileMessage.textContent = error.message || 'Profil fonini saqlashda xatolik yuz berdi.';
        }
    });
});

try {
    const currentUser = readCurrentUser();
    if (currentUser) showProfile(currentUser);
} catch (error) {
    formMessage.textContent = error.message;
}