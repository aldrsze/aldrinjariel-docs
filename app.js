const themes = ['kanagawa', 'everforest', 'rose-pine', 'alabaster', 'espresso', 'gruvbox'];
const savedTheme = localStorage.getItem('docs-theme');

if (themes.includes(savedTheme)) {
  document.documentElement.dataset.theme = savedTheme;
}

document.addEventListener('DOMContentLoaded', startApp);

function startApp() {
  const app = document.getElementById('app');
  const searchInput = document.getElementById('search-input');
  const searchStatus = document.getElementById('search-status');
  const topicLinks = document.getElementById('topic-links');
  const sectionLinks = document.getElementById('section-links');
  const sectionNav = document.getElementById('section-nav');
  const sidebar = document.getElementById('topic-sidebar');
  const menuButton = document.getElementById('menu-toggle');
  const closeButton = document.getElementById('section-close');
  const backToTop = document.getElementById('back-to-top');
  const themeSelects = document.querySelectorAll('[data-theme-select]');
  let topics = [];
  let activeTopicId = '';
  let activeTopicData = null;
  let requestNumber = 0;

  setupThemeSelects(themeSelects);
  setupMenu(sidebar, menuButton, closeButton);
  setupMobileScroll(sidebar, searchInput, backToTop);
  searchInput.addEventListener('input', filterTopic);
  topicLinks.addEventListener('click', function () {
    closeMenu();
  });
  sectionNav.addEventListener('click', function () {
    closeMenu();
  });
  document.addEventListener('keydown', handleSearchKeys);

  window.addEventListener('hashchange', function () {
    const route = readRoute();
    const topic = findTopic(route.topicId);
    if (!topic) {
      return;
    }
    if (topic.id !== activeTopicId) {
      loadTopic(topic, route.sectionId);
    } else if (route.sectionId && activeTopicData) {
      scrollToSection(route.sectionId);
    }
  });

  fetchJson('data/index.json')
    .then(function (index) {
      if (!index || !Array.isArray(index.topics) || index.topics.length === 0) {
        throw new Error('The topic index is empty or invalid.');
      }
      topics = index.topics;
      renderTopicLinks();

      const route = readRoute();
      const initialTopic = findTopic(route.topicId) || topics[0];
      if (initialTopic.id !== route.topicId) {
        window.history.replaceState(null, '', '#' + initialTopic.id);
      }
      loadTopic(initialTopic, route.sectionId);
    })
    .catch(function (error) {
      showError('The topic list could not be loaded.', error);
    });

  function findTopic(topicId) {
    for (let index = 0; index < topics.length; index += 1) {
      if (topics[index].id === topicId) {
        return topics[index];
      }
    }
    return null;
  }

  function renderTopicLinks() {
    topicLinks.textContent = '';
    for (let index = 0; index < topics.length; index += 1) {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = '#' + topics[index].id;
      link.dataset.topicId = topics[index].id;
      link.textContent = topics[index].title;
      item.appendChild(link);
      topicLinks.appendChild(item);
    }
  }

  function setActiveTopicLink() {
    const links = topicLinks.querySelectorAll('a');
    for (let index = 0; index < links.length; index += 1) {
      if (links[index].dataset.topicId === activeTopicId) {
        links[index].setAttribute('aria-current', 'page');
      } else {
        links[index].removeAttribute('aria-current');
      }
    }
  }

  function loadTopic(topic, sectionId) {
    if (activeTopicId === topic.id && activeTopicData) {
      if (sectionId) {
        scrollToSection(sectionId);
      }
      return;
    }

    activeTopicId = topic.id;
    activeTopicData = null;
    requestNumber += 1;
    const thisRequest = requestNumber;
    sidebar.classList.remove('is-hidden');
    searchInput.value = '';
    searchInput.disabled = true;
    searchInput.placeholder = 'Loading ' + topic.title + '...';
    searchStatus.textContent = 'Loading ' + topic.title + '...';
    app.textContent = '';
    sectionLinks.textContent = '';
    app.setAttribute('aria-busy', 'true');
    setActiveTopicLink();

    fetchJson(topic.file)
      .then(function (data) {
        if (thisRequest !== requestNumber) {
          return;
        }
        if (!data || !Array.isArray(data.sections)) {
          throw new Error('The topic data is invalid.');
        }
        activeTopicData = data;
        searchInput.disabled = false;
        searchInput.placeholder = 'Search commands';
        renderTopic(topic, data);
        app.removeAttribute('aria-busy');
        filterTopic();
        if (sectionId) {
          scrollToSection(sectionId);
        }
      })
      .catch(function (error) {
        if (thisRequest === requestNumber) {
          showError('This cheatsheet could not be loaded.', error);
        }
      });
  }

  function renderTopic(topic, data) {
    app.textContent = '';
    sectionLinks.textContent = '';

    const header = document.createElement('header');
    header.className = 'topic-header';
    const title = document.createElement('h1');
    title.textContent = topic.title;
    header.appendChild(title);

    if (data.description) {
      const description = document.createElement('p');
      description.className = 'topic-description';
      description.textContent = data.description;
      header.appendChild(description);
    }
    if (data.intro) {
      const intro = document.createElement('p');
      intro.className = 'topic-intro';
      const key = document.createElement('kbd');
      key.textContent = data.intro.shortcut;
      intro.appendChild(key);
      intro.appendChild(document.createTextNode(' ' + data.intro.action));
      header.appendChild(intro);
    }
    app.appendChild(header);

    const noResults = document.createElement('p');
    noResults.className = 'empty-state';
    noResults.id = 'empty-state';
    noResults.textContent = 'No matching sections or commands.';
    noResults.hidden = true;
    app.appendChild(noResults);

    for (let index = 0; index < data.sections.length; index += 1) {
      const sectionData = data.sections[index];
      const section = createSection(sectionData, index);
      addSectionLink(sectionData);
      app.appendChild(section);
    }
  }

  function createSection(sectionData, index) {
    const section = document.createElement('section');
    section.className = 'cheat-section';
    section.id = sectionData.id;

    const heading = document.createElement('h2');
    const number = document.createElement('span');
    number.className = 'section-number';
    number.setAttribute('aria-hidden', 'true');
    let sectionNumber = String(index + 1);
    if (sectionNumber.length === 1) {
      sectionNumber = '0' + sectionNumber;
    }
    number.textContent = sectionNumber;
    heading.appendChild(number);
    heading.appendChild(document.createTextNode(sectionData.title));
    section.appendChild(heading);

    if (sectionData.commands.length > 0) {
      section.appendChild(createTable(sectionData.commands, 'command-table'));
    }
    if (sectionData.note) {
      const note = document.createElement('p');
      note.textContent = sectionData.note;
      section.appendChild(note);
    }
    for (let index = 0; index < sectionData.tips.length; index += 1) {
      section.appendChild(createTip(sectionData.tips[index]));
    }
    section.dataset.search = section.textContent.toLowerCase();
    return section;
  }

  function createTable(commands, className) {
    const table = document.createElement('table');
    table.className = className;

    const head = document.createElement('thead');
    const headerRow = document.createElement('tr');
    const commandHeader = document.createElement('th');
    commandHeader.scope = 'col';
    commandHeader.textContent = 'Command';
    const actionHeader = document.createElement('th');
    actionHeader.scope = 'col';
    actionHeader.textContent = 'Action';
    headerRow.appendChild(commandHeader);
    headerRow.appendChild(actionHeader);
    head.appendChild(headerRow);
    table.appendChild(head);

    const body = document.createElement('tbody');
    for (let index = 0; index < commands.length; index += 1) {
      const command = commands[index];
      const row = document.createElement('tr');
      row.dataset.search = (command.shortcut + ' ' + command.action).toLowerCase();
      const keyCell = document.createElement('td');
      const key = document.createElement('kbd');
      key.textContent = command.shortcut;
      keyCell.appendChild(key);

      const actionCell = document.createElement('td');
      actionCell.textContent = command.action;
      row.appendChild(keyCell);
      row.appendChild(actionCell);
      body.appendChild(row);
    }
    table.appendChild(body);
    return table;
  }

  function createTip(tip) {
    const aside = document.createElement('aside');
    aside.className = 'tip';
    if (tip.title) {
      const title = document.createElement('h3');
      title.textContent = tip.title;
      aside.appendChild(title);
    }
    if (tip.text) {
      const text = document.createElement('p');
      text.textContent = tip.text;
      aside.appendChild(text);
    }
    if (tip.commands.length > 0) {
      aside.appendChild(createTable(tip.commands, 'extra-table'));
    }
    return aside;
  }

  function addSectionLink(sectionData) {
    const item = document.createElement('li');
    item.id = 'link-' + sectionData.id;
    const link = document.createElement('a');
    link.href = '#' + activeTopicId + '/' + sectionData.id;
    link.textContent = sectionData.title;
    item.appendChild(link);
    sectionLinks.appendChild(item);
  }

  function filterTopic() {
    if (!activeTopicData) {
      return;
    }
    const query = searchInput.value.trim().toLowerCase();
    const sections = app.querySelectorAll('.cheat-section');
    let matchingRows = 0;
    let visibleSections = 0;

    for (let sectionIndex = 0; sectionIndex < sections.length; sectionIndex += 1) {
      const section = sections[sectionIndex];
      const heading = section.querySelector('h2').textContent.toLowerCase();
      const sectionMatches = query === '' || section.dataset.search.includes(query);
      const rows = section.querySelectorAll('tr[data-search]');
      for (let rowIndex = 0; rowIndex < rows.length; rowIndex += 1) {
        const row = rows[rowIndex];
        const rowMatches = query === '' || heading.includes(query) || row.dataset.search.includes(query);
        row.hidden = !rowMatches;
        if (rowMatches) {
          matchingRows += 1;
        }
      }

      section.hidden = !sectionMatches;
      if (sectionMatches) {
        visibleSections += 1;
      }
      const navItem = document.getElementById('link-' + section.id);
      navItem.hidden = !sectionMatches;
    }

    const emptyState = document.getElementById('empty-state');
    emptyState.hidden = visibleSections > 0;
    if (query === '') {
      searchStatus.textContent = matchingRows + ' reference entries';
    } else if (matchingRows > 0) {
      searchStatus.textContent = matchingRows + ' matches in ' + visibleSections + ' sections';
    } else if (visibleSections > 0) {
      searchStatus.textContent = 'No command rows match; matching notes are shown.';
    } else {
      searchStatus.textContent = 'No matches';
    }
  }

  function handleSearchKeys(event) {
    const activeElement = document.activeElement;
    const tagName = activeElement ? activeElement.tagName : '';
    const isFormControl = tagName === 'INPUT' || tagName === 'SELECT' || tagName === 'TEXTAREA';
    const isEditable = activeElement && activeElement.isContentEditable;
    if (event.key === '/' && !isFormControl && !isEditable) {
      event.preventDefault();
      searchInput.focus();
    }
    if (event.key === 'Escape') {
      if (searchInput.value !== '') {
        event.preventDefault();
        searchInput.value = '';
        filterTopic();
      }
      if (document.activeElement === searchInput) {
        searchInput.blur();
      }
      if (sidebar.classList.contains('nav-open')) {
        closeMenu();
      }
    }
  }

  function closeMenu() {
    sidebar.classList.remove('nav-open');
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.setAttribute('aria-label', 'Open section navigation');
  }

  function showError(messageText, error) {
    app.textContent = '';
    app.removeAttribute('aria-busy');
    const message = document.createElement('p');
    message.className = 'load-error';
    message.setAttribute('role', 'alert');
    message.textContent = messageText;
    app.appendChild(message);
    searchInput.disabled = true;
    searchStatus.textContent = '';
    console.error(messageText, error);
  }

  function scrollToSection(sectionId) {
    const section = document.getElementById(sectionId);
    if (section) {
      section.scrollIntoView();
      const links = sectionLinks.querySelectorAll('a');
      const activeHref = '#' + activeTopicId + '/' + sectionId;
      for (let index = 0; index < links.length; index += 1) {
        if (links[index].getAttribute('href') === activeHref) {
          links[index].setAttribute('aria-current', 'location');
        } else {
          links[index].removeAttribute('aria-current');
        }
      }
    }
  }

  function readRoute() {
    const parts = window.location.hash.substring(1).split('/');
    return {
      topicId: decodeURIComponent(parts[0] || ''),
      sectionId: decodeURIComponent(parts[1] || '')
    };
  }
}

function setupThemeSelects(themeSelects) {
  const storedTheme = localStorage.getItem('docs-theme');
  const selectedTheme = themes.includes(storedTheme) ? storedTheme : 'system';
  for (let index = 0; index < themeSelects.length; index += 1) {
    themeSelects[index].value = selectedTheme;
    themeSelects[index].addEventListener('change', function () {
      const theme = this.value;
      if (theme === 'system') {
        document.documentElement.removeAttribute('data-theme');
      } else {
        document.documentElement.dataset.theme = theme;
      }
      localStorage.setItem('docs-theme', theme);
      for (let otherIndex = 0; otherIndex < themeSelects.length; otherIndex += 1) {
        themeSelects[otherIndex].value = theme;
      }
    });
  }
}

function setupMenu(sidebar, menuButton, closeButton) {
  menuButton.addEventListener('click', function () {
    const isOpen = menuButton.getAttribute('aria-expanded') === 'true';
    if (isOpen) {
      closeMenu();
    } else {
      sidebar.classList.remove('is-hidden');
      sidebar.classList.add('nav-open');
      menuButton.setAttribute('aria-expanded', 'true');
      menuButton.setAttribute('aria-label', 'Close section navigation');
    }
  });
  closeButton.addEventListener('click', closeMenu);
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') {
      closeMenu();
    }
  });

  function closeMenu() {
    sidebar.classList.remove('nav-open');
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.setAttribute('aria-label', 'Open section navigation');
  }
}

function setupMobileScroll(sidebar, searchInput, backToTop) {
  const mobileQuery = window.matchMedia('(max-width: 48rem)');
  let lastScrollY = window.scrollY;

  function onScroll() {
    if (!mobileQuery.matches) {
      sidebar.classList.remove('is-hidden');
      backToTop.classList.remove('is-visible');
      return;
    }
    lastScrollY = updateMobileHeader(sidebar, searchInput, backToTop, lastScrollY);
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  searchInput.addEventListener('focus', function () {
    sidebar.classList.remove('is-hidden');
  });
  backToTop.addEventListener('click', function () {
    sidebar.classList.remove('is-hidden');
    window.scrollTo(0, 0);
  });
}

function updateMobileHeader(sidebar, searchInput, backToTop, lastScrollY) {
  let currentY = window.scrollY;
  if (currentY < 0) {
    currentY = 0;
  }
  if (currentY > 240) {
    backToTop.classList.add('is-visible');
  } else {
    backToTop.classList.remove('is-visible');
  }
  // Keep header visible while near top, searching, or using the section drawer.
  const keepHeader = currentY <= 80 || sidebar.classList.contains('nav-open') || document.activeElement === searchInput || searchInput.value.trim() !== '';
  if (keepHeader) {
    sidebar.classList.remove('is-hidden');
    return currentY;
  }
  if (Math.abs(currentY - lastScrollY) < 8) {
    return lastScrollY;
  }
  if (currentY > lastScrollY) {
    sidebar.classList.add('is-hidden');
  } else {
    sidebar.classList.remove('is-hidden');
  }
  return currentY;
}

function fetchJson(file) {
  return fetch(file).then(function (response) {
    if (!response.ok) {
      throw new Error('Request failed with status ' + response.status);
    }
    return response.json();
  });
}
