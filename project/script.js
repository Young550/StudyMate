'use strict';

const subjects = {
    math: 'Математика',
    physics: 'Физика',
    languages: 'Языки',
    programming: 'Программирование',
    history: 'История'
};

const page = document.body.dataset.page;
const modal = document.getElementById('authModal');
const openAuth = document.getElementById('openAuthBtn');

let notes = [];
let saved = new Set();
let currentUser = null;
let bookmarkBusy = false;

async function request(url, method = 'GET', body) {
    const options = {
        method,
        cache: 'no-store'
    };

    if (body !== undefined) {
        options.headers = {
            'Content-Type': 'application/json'
        };
        options.body = JSON.stringify(body);
    }

    const response = await fetch(url, options);
    const data = await response.json();

    if (!response.ok) {
        const error = new Error(data.error || 'Ошибка запроса');
        error.status = response.status;
        throw error;
    }

    return data;
}

async function loadUser() {
    try {
        currentUser = await request('/api/me');
    } catch (error) {
        if (error.status !== 401) throw error;
        currentUser = null;
    }
}

async function loadBookmarks() {
    saved = currentUser
        ? new Set(await request('/api/bookmarks'))
        : new Set();
}

async function changeBookmark(id) {
    if (saved.has(id)) {
        await request(
            '/api/bookmarks/' + encodeURIComponent(id),
            'DELETE'
        );

        saved.delete(id);
    } else {
        await request('/api/bookmarks', 'POST', {
            materialId: id
        });

        saved.add(id);
    }

    updateSavedCount();
}

function updateSavedCount() {
    document.getElementById('savedCount').textContent = saved.size;
}

function make(tag, className = '', text) {
    const element = document.createElement(tag);
    element.className = className;

    if (text !== undefined) {
        element.textContent = text;
    }

    return element;
}

function updateBookmark(button, note) {
    const active = saved.has(note.id);

    button.textContent = active
        ? 'В закладках ✓'
        : 'В закладки';

    button.setAttribute('aria-pressed', String(active));

    button.setAttribute(
        'aria-label',
        (active
            ? 'Убрать из закладок: '
            : 'Сохранить в закладки: ') + note.title
    );
}

function createCard(note, copy = false) {
    const card = make('article', 'note-card');

    if (!copy) card.id = note.id;

    const meta = make('div', 'note-meta');

    meta.append(
        make('span', 'note-subject', subjects[note.subject]),
        make('span', 'file-badge', note.format)
    );

    const download = make('button', 'download-btn', 'Скачать');
    download.type = 'button';

    const bookmark = make('button', 'bookmark-btn');
    bookmark.type = 'button';
    bookmark.dataset.note = note.id;

    if (copy) {
        download.tabIndex = -1;
        bookmark.tabIndex = -1;
    }

    updateBookmark(bookmark, note);

    const actions = make('div', 'note-actions');
    actions.append(download, bookmark);

    card.append(
        meta,
        make('h3', '', note.title),
        make('p', 'note-author', 'Автор: ' + note.author),
        make('p', 'note-description', note.description),
        actions
    );

    return card;
}

function refreshBookmarks() {
    document.querySelectorAll('button[data-note]').forEach(button => {
        const note = notes.find(item => item.id === button.dataset.note);

        if (note) updateBookmark(button, note);
    });

    updateSavedCount();
}

function handleError(error) {
    if (error.status === 401) {
        location.reload();
        return;
    }

    alert(error.message);
}

function initBookmarks() {
    document.addEventListener('click', async event => {
        const button = event.target.closest('button[data-note]');

        if (!button || bookmarkBusy) return;

        if (!currentUser) {
            openAuth.click();
            return;
        }

        bookmarkBusy = true;
        button.disabled = true;

        try {
            await changeBookmark(button.dataset.note);
            refreshBookmarks();
        } catch (error) {
            handleError(error);
        } finally {
            bookmarkBusy = false;
            button.disabled = false;
        }
    });
}

function initAuth() {
    const form = document.getElementById('authForm');
    const email = document.getElementById('authEmail');
    const password = document.getElementById('authPassword');
    const title = document.getElementById('authTitle');
    const submit = form.querySelector('button[type="submit"]');

    let isRegister = false;

    const switchButton = make(
        'button',
        'primary-btn auth-submit-btn'
    );

    switchButton.type = 'button';
    switchButton.style.marginTop = '10px';

    const message = make('p');
    message.style.marginTop = '12px';
    message.setAttribute('role', 'status');

    form.append(switchButton, message);

    function updateForm() {
        const loggedIn = Boolean(currentUser);

        openAuth.textContent = loggedIn
            ? currentUser.email
            : 'Войти / Профиль';

        email.closest('.form-group').hidden = loggedIn;
        password.closest('.form-group').hidden = loggedIn;

        email.required = !loggedIn;
        password.required = !loggedIn;
        email.disabled = loggedIn;
        password.disabled = loggedIn;

        switchButton.hidden = loggedIn;

        password.autocomplete = isRegister
            ? 'new-password'
            : 'current-password';

        switchButton.textContent = isRegister
            ? 'Уже есть аккаунт'
            : 'Создать аккаунт';

        if (loggedIn) {
            title.textContent = 'Личный кабинет';
            submit.textContent = 'Выйти из аккаунта';
            message.textContent = currentUser.email;
            return;
        }

        title.textContent = isRegister
            ? 'Регистрация'
            : 'Авторизация';

        submit.textContent = isRegister
            ? 'Зарегистрироваться'
            : 'Войти';

        message.textContent = '';
    }

    openAuth.addEventListener('click', () => {
        if (!modal.open) {
            modal.showModal();
            document.body.classList.add('modal-open');
        }
    });

    document.getElementById('closeAuthBtn')
        .addEventListener('click', () => modal.close());

    modal.addEventListener('close', () => {
        document.body.classList.remove('modal-open');
        openAuth.focus();
    });

    modal.addEventListener('click', event => {
        if (event.target !== modal) return;

        const rect = modal.getBoundingClientRect();

        if (
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom
        ) {
            modal.close();
        }
    });

    switchButton.addEventListener('click', () => {
        isRegister = !isRegister;
        updateForm();
    });

    form.addEventListener('submit', async event => {
        event.preventDefault();

        submit.disabled = true;
        switchButton.disabled = true;

        try {
            if (currentUser) {
                await request('/api/logout', 'POST');
                location.reload();
                return;
            }

            const endpoint = isRegister
                ? '/api/register'
                : '/api/login';

            await request(endpoint, 'POST', {
                email: email.value.trim(),
                password: password.value
            });

            if (isRegister) {
                isRegister = false;
                password.value = '';

                updateForm();

                message.textContent =
                    'Аккаунт создан. Теперь войдите.';
            } else {
                location.reload();
            }
        } catch (error) {
            message.textContent = error.message;
        } finally {
            submit.disabled = false;
            switchButton.disabled = false;
        }
    });

    updateForm();
}

function renderSubject() {
    const visible = notes.filter(
        note => note.subject === document.body.dataset.subject
    );

    document.getElementById('notesList').replaceChildren(
        ...visible.map(note => createCard(note))
    );

    document.getElementById('resultCount').textContent =
        'Материалов: ' + visible.length;

    document.getElementById('emptyState').hidden =
        visible.length > 0;

    const selected = document.getElementById(
        location.hash.slice(1)
    );

    if (selected) selected.scrollIntoView();
}

function initCarousel() {
    const track = document.getElementById('carouselTrack');
    const viewport = document.getElementById('carouselViewport');
    const recommended = notes.slice(0, 10);

    if (!recommended.length) return;

    for (let copy = 0; copy < 2; copy++) {
        const group = make('div', 'carousel-group');

        if (copy) {
            group.setAttribute('aria-hidden', 'true');
        }

        group.append(
            ...recommended.map(note => createCard(note, Boolean(copy)))
        );

        track.append(group);
    }

    let hovered = false;
    let focused = false;
    let offset = 0;
    let lastFrame = null;
    let loopWidth = track.firstElementChild.getBoundingClientRect().width;

    const speed = 70;

    viewport.addEventListener('mouseenter', () => {
        hovered = true;
    });

    viewport.addEventListener('mouseleave', () => {
        hovered = false;
    });

    viewport.addEventListener('focusin', () => {
        focused = true;
    });

    viewport.addEventListener('focusout', event => {
        focused = viewport.contains(event.relatedTarget);
    });

    new ResizeObserver(() => {
        loopWidth = track.firstElementChild.getBoundingClientRect().width;

        if (loopWidth > 0) offset %= loopWidth;
    }).observe(track.firstElementChild);

    const selectedId = new URLSearchParams(location.search).get('note');

    const selected = selectedId
        ? document.getElementById(selectedId)
        : null;

    if (selected && track.contains(selected)) {
        selected.classList.add('search-highlight');
        offset = selected.offsetLeft;
    }

    function move(time) {
        const seconds = lastFrame === null
            ? 0
            : Math.min((time - lastFrame) / 1000, 0.05);

        lastFrame = time;

        if (
            !hovered &&
            !focused &&
            !document.hidden &&
            !modal.open &&
            loopWidth > 0
        ) {
            offset = (offset + speed * seconds) % loopWidth;
        }

        track.style.transform = `translate3d(-${offset}px, 0, 0)`;

        requestAnimationFrame(move);
    }

    requestAnimationFrame(move);
}

function normalize(value) {
    return value.toLocaleLowerCase('ru').replaceAll('ё', 'е');
}

function getNoteLink(note) {
    if (note.subject === 'history') {
        return 'index.html?note=' +
            encodeURIComponent(note.id) +
            '#recent-notes';
    }

    return note.subject + '.html#' + note.id;
}

function searchNotes(query) {
    const words = normalize(query.trim())
        .split(/\s+/)
        .filter(Boolean);

    if (!words.length) return [];

    return notes.filter(note => {
        const text = normalize([
            note.title,
            subjects[note.subject],
            ...note.tags
        ].join(' '));

        return words.every(word => text.includes(word));
    }).slice(0, 6);
}

function SearchApp() {
    const h = React.createElement;

    const [query, setQuery] = React.useState('');
    const [open, setOpen] = React.useState(false);

    const matches = searchNotes(query);
    const showSuggestions = open && Boolean(query.trim());

    function submit(event) {
        event.preventDefault();

        if (matches.length) {
            location.href = getNoteLink(matches[0]);
        } else {
            setOpen(true);
        }
    }

    return h('div', {
        className: 'search-wrap',
        onBlur: event => {
            if (!event.currentTarget.contains(event.relatedTarget)) {
                setOpen(false);
            }
        }
    },

        h('form', {
            className: 'search-form',
            role: 'search',
            autoComplete: 'off',
            onSubmit: submit
        },

            h('label', {
                className: 'sr-only',
                htmlFor: 'searchInput'
            }, 'Поиск материалов'),

            h('input', {
                id: 'searchInput',
                type: 'search',
                role: 'combobox',
                value: query,
                maxLength: 200,
                placeholder: 'Название, предмет или тег…',
                'aria-autocomplete': 'list',
                'aria-expanded': showSuggestions,
                'aria-controls': 'searchSuggestions',

                onFocus: () => setOpen(true),

                onChange: event => {
                    setQuery(event.target.value);
                    setOpen(true);
                },

                onKeyDown: event => {
                    if (event.key === 'Escape') setOpen(false);
                }
            }),

            h('button', {
                type: 'submit',
                className: 'primary-btn'
            }, 'Искать')
        ),

        showSuggestions && h('div', {
            id: 'searchSuggestions',
            className: 'suggestions',
            role: 'listbox',
            'aria-label': 'Похожие материалы'
        },

            matches.length

                ? matches.map(note => h('a', {
                    key: note.id,
                    className: 'suggestion',
                    href: getNoteLink(note),
                    role: 'option'
                },

                    note.title,

                    h('small', null,
                        subjects[note.subject] + ' · ' + note.format
                    )
                ))

                : h('div', {
                    className: 'search-empty',
                    role: 'option',
                    'aria-disabled': 'true'
                }, 'Ничего не найдено')
        ),

        h('span', {
            className: 'sr-only',
            role: 'status'
        },

            showSuggestions
                ? matches.length
                    ? 'Найдено вариантов: ' + matches.length
                    : 'Ничего не найдено'
                : ''
        )
    );
}

function SavedCard({ note, onRemove }) {
    const container = React.useRef(null);

    React.useEffect(() => {
        const card = createCard(note);
        const button = card.querySelector('.bookmark-btn');

        button.removeAttribute('data-note');
        button.addEventListener('click', () => onRemove(note.id));

        container.current.replaceChildren(card);
    }, [note, onRemove]);

    return React.createElement('div', {
        ref: container,
        style: { display: 'contents' }
    });
}

function SavedApp() {
    const h = React.createElement;

    const [savedIds, setSavedIds] = React.useState([...saved]);

    const visible = notes.filter(
        note => savedIds.includes(note.id)
    );

    React.useEffect(() => {
        updateSavedCount();

        document.getElementById('resultCount').textContent =
            'Материалов: ' + visible.length;
    }, [savedIds, visible.length]);

    async function remove(id) {
        if (bookmarkBusy || !saved.has(id)) return;

        bookmarkBusy = true;

        try {
            await changeBookmark(id);
            setSavedIds([...saved]);
        } catch (error) {
            handleError(error);
        } finally {
            bookmarkBusy = false;
        }
    }

    if (!currentUser) {
        return h('div', { className: 'empty-state' },

            h('h3', null, 'Войдите в аккаунт'),

            h('p', null,
                'Авторизуйтесь для просмотра закладок.'
            ),

            h('button', {
                type: 'button',
                className: 'primary-btn',
                onClick: () => openAuth.click()
            }, 'Войти')
        );
    }

    if (!visible.length) {
        return h('div', { className: 'empty-state' },

            h('h3', null, 'Пока ничего не сохранено'),

            h('p', null,
                'Нажмите «В закладки» на карточке материала.'
            ),

            h('a', {
                className: 'primary-btn',
                href: 'index.html#recent-notes'
            }, 'Выбрать материалы')
        );
    }

    return h('div', { className: 'notes-list' },

        visible.map(note => h(SavedCard, {
            key: note.id,
            note,
            onRemove: remove
        }))
    );
}

function mountReact(id, Component) {
    ReactDOM.createRoot(
        document.getElementById(id)
    ).render(React.createElement(Component));
}

async function init() {
    notes = await request('/api/materials');

    await loadUser();
    await loadBookmarks();

    initAuth();
    initBookmarks();
    updateSavedCount();

    if (page === 'subject') {
        renderSubject();
    }

    if (page === 'home') {
        initCarousel();
        mountReact('reactSearch', SearchApp);
    }

    if (page === 'saved') {
        mountReact('savedReact', SavedApp);
    }
}

init().catch(error => {
    console.error('Ошибка запуска StudyMate:', error);
});