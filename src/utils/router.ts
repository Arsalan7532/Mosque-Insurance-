// Utility router keeping frontend in perfect sync with Django paths

export interface RouteState {
  path: string;
  view: string;
  step?: number;
  mosqueId?: string;
  isEdit?: boolean;
  isNew?: boolean;
  isEndorsement?: boolean;
  params: URLSearchParams;
}

export const DJANGO_PATHS = {
  home: '/',
  signin: '/account/signin/',
  login: '/account/login/',
  logout: '/account/logout/',
  mainform: '/account/mainform/',
  personform: '/account/personform/',
  buildform: '/account/buildform/',
  boardform: '/account/boardform/',
  questionform: '/account/questionform/',
  insurance: '/insurance/',
  myinsurance: '/insurance/myinsurance/',
  requestEndorsement: '/insurance/request-endorsement/',
  pay: '/pay/',
  admin: '/Admin/',
  documents: '/insurance/documents/',
  tracking: '/insurance/tracking/',
  notifications: '/notifications/',
};

export function parseCurrentRoute(): RouteState {
  if (typeof window === 'undefined') {
    return {
      path: '/',
      view: 'dashboard',
      params: new URLSearchParams(),
    };
  }

  const path = window.location.pathname;
  const search = window.location.search;
  const params = new URLSearchParams(search);

  const mosqueId = params.get('mosque_id') || undefined;
  const isEdit = params.get('edit') === 'true';
  const isNew = params.get('new') === 'true';
  const isEndorsement = params.get('endorsement') === 'true';
  const stepParam = params.get('step');

  let view = 'dashboard';
  let step = 1;

  if (path === '/account/signin/') {
    view = 'auth_signin';
  } else if (path === '/account/login/') {
    view = 'auth_login';
  } else if (path === '/account/logout/') {
    view = 'auth_logout';
  } else if (path.startsWith('/account/questionform/')) {
    view = 'forms';
    step = 5;
  } else if (path.startsWith('/account/mainform/')) {
    view = 'forms';
    step = stepParam === '5' ? 5 : 1;
  } else if (path.startsWith('/account/personform/')) {
    view = 'forms';
    step = 2;
  } else if (path.startsWith('/account/buildform/')) {
    view = 'forms';
    step = 3;
  } else if (path.startsWith('/account/boardform/')) {
    view = 'forms';
    step = 4;
  } else if (path === '/insurance/myinsurance/') {
    view = 'policies';
  } else if (path === '/insurance/request-endorsement/') {
    view = 'endorsement_request';
  } else if (path.startsWith('/insurance/documents/')) {
    view = 'documents';
  } else if (path.startsWith('/insurance/tracking/')) {
    view = 'tracking';
  } else if (path.startsWith('/insurance/')) {
    view = 'coverage';
  } else if (path.startsWith('/pay/')) {
    view = 'payment';
  } else if (
    path === '/Admin' ||
    path.startsWith('/Admin/') ||
    path === '/admin' ||
    path.startsWith('/admin/')
  ) {
    view = 'admin';
  } else if (path.startsWith('/notifications/')) {
    view = 'notifications';
  } else {
    view = 'dashboard';
  }

  return {
    path,
    view,
    step,
    mosqueId,
    isEdit,
    isNew,
    isEndorsement,
    params,
  };
}

export function navigateTo(
  path: string,
  searchParams?: Record<string, string | number | boolean | undefined>,
  replace = false
) {
  if (typeof window === 'undefined') return;

  const url = new URL(path, window.location.origin);
  if (searchParams) {
    Object.entries(searchParams).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        url.searchParams.set(k, String(v));
      }
    });
  }

  const finalUrl = url.pathname + url.search;

  // Always let Django handle native /Admin/ via full page navigation
  if (
    url.pathname === '/Admin' ||
    url.pathname.startsWith('/Admin/') ||
    url.pathname === '/admin' ||
    url.pathname.startsWith('/admin/')
  ) {
    window.location.assign(finalUrl);
    return;
  }

  if (replace) {
    window.history.replaceState({}, '', finalUrl);
  } else {
    window.history.pushState({}, '', finalUrl);
  }

  window.dispatchEvent(new Event('popstate'));
}
