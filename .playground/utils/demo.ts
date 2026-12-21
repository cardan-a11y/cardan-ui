type NavItem = MenuItem & {
  to: string;
  /** Current only on its own path, not on the pages below it */
  exact?: boolean;
};

export const navGroups: { id: string; label: string; items: NavItem[] }[] = [
  {
    id: 'start',
    label: 'Start',
    items: [
      { id: 'home', to: '/', label: 'Getting Started' },
      { id: 'changelog', to: '/changelog', label: 'Changelog' },
    ],
  },
  {
    id: 'brand',
    label: 'Brand',
    items: [
      { id: 'colors', to: '/colors', label: 'Colors' },
      { id: 'logo', to: '/logo', label: 'Logo' },
      { id: 'typography', to: '/typography', label: 'Typography' },
      { id: 'icons', to: '/icons', label: 'Icons' },
      { id: 'cards', to: '/cards', label: 'Cards & graphics' },
    ],
  },
  {
    id: 'layout',
    label: 'Layout',
    items: [
      { id: 'layout', to: '/layout', label: 'App layout' },
      { id: 'page-header', to: '/page-header', label: 'Page & section header' },
      { id: 'divider', to: '/divider', label: 'Divider' },
      { id: 'error-page', to: '/error-page', label: 'Error page' },
      { id: 'breadcrumbs', to: '/breadcrumbs', label: 'Breadcrumbs' },
      { id: 'tabs', to: '/tabs', label: 'Tabs' },
      { id: 'nav-tabs', to: '/nav-tabs', label: 'Nav tabs' },
      { id: 'accordion', to: '/accordion', label: 'Accordion' },
    ],
  },
  {
    id: 'actions',
    label: 'Actions',
    items: [
      { id: 'buttons', to: '/buttons', label: 'Buttons & Links' },
      { id: 'button-group', to: '/button-group', label: 'Button group' },
      { id: 'tooltip', to: '/tooltip', label: 'Tooltip & Popover' },
      { id: 'dialog', to: '/dialog', label: 'Modal Dialog' },
      { id: 'confirm-dialog', to: '/confirm-dialog', label: 'Confirm Dialog' },
      { id: 'cookies', to: '/cookies', label: 'Cookie Consent' },
    ],
  },
  {
    id: 'forms',
    label: 'Forms',
    items: [
      { id: 'form', to: '/form', label: 'Form inputs' },
      { id: 'combobox', to: '/combobox', label: 'ComboBox' },
    ],
  },
  {
    id: 'feedback',
    label: 'Feedback',
    items: [
      { id: 'text', to: '/text', label: 'Chip, Callout & Toast' },
      { id: 'empty-message', to: '/empty-message', label: 'Empty message' },
      { id: 'skeleton', to: '/skeleton', label: 'Skeleton screens' },
    ],
  },
  {
    id: 'data',
    label: 'Data',
    items: [
      { id: 'table', to: '/table', label: 'Table, Pagination & Filter' },
      { id: 'details-list', to: '/details-list', label: 'Details list' },
      { id: 'row-list', to: '/row-list', label: 'Row list' },
      { id: 'meter', to: '/meter', label: 'Meter & data colors' },
      { id: 'numbers', to: '/numbers', label: 'Numbers & Prices' },
      { id: 'dates', to: '/dates', label: 'Dates & Times' },
      { id: 'pricing', to: '/pricing', label: 'Pricing Card' },
    ],
  },
  {
    id: 'content',
    label: 'Content',
    items: [
      { id: 'prose', to: '/prose', label: 'Prose' },
      { id: 'md', to: '/markdown', label: 'Markdown' },
      {
        id: 'markdown-editor',
        to: '/markdown-editor',
        label: 'Markdown Editor',
      },
      { id: 'video', to: '/video', label: 'Video Player' },
    ],
  },
  {
    id: 'auth',
    label: 'Auth',
    items: [
      { id: 'auth', to: '/auth', label: 'Sign-in and MFA', exact: true },
      { id: 'auth-account', to: '/auth/account', label: 'Account and session' },
      {
        id: 'auth-organization',
        to: '/auth/organization',
        label: 'Organization members',
      },
    ],
  },
];

export const navList: MenuItem[] = navGroups.flatMap((group) => group.items);

/** AppShell's arrangements, each on a page of the `shell-demo` layout */
export const shellArrangements = [
  { id: 'sidebar', to: '/shell/sidebar', label: 'Sidebar beside everything' },
  { id: 'centered', to: '/shell/centered', label: 'Centred box' },
  { id: 'stacked', to: '/shell/stacked', label: 'Stacked' },
  { id: 'none', to: '/shell/none', label: 'Without layout' },
] as const;
