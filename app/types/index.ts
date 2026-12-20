import type { RouteLocationRaw } from 'vue-router';
import type Dialog from '../components/Dialog.vue';
import type ConfirmDialog from '../components/ConfirmDialog.vue';
import type MobileMenu from '../components/MobileMenu.vue';
import type Form from '../components/Form.vue';
import type Textarea from '../components/Textarea.vue';
import type Input from '../components/Input.vue';
import type FileInput from '../components/FileInput.vue';
import type Button from '../components/Button.vue';
import type Popover from '../components/Popover.vue';
import type MarkdownEditor from '../components/Markdown/MarkdownEditor.vue';
import type Tabs from '../components/Tabs.vue';
import type UserMenu from '../components/UserMenu.vue';

declare global {
  /** A toast for `useToast().createToast()`: the props of Toast, with an id of its own or a generated one */
  type Toast = {
    color?: ToastColor;
    icon?: string;
    label?: string;
    /** The language of the label, when it is not the page's */
    lang?: string;
    id?: string;
    timeout?: number;
  };

  type ToastColor = 'blue' | 'green' | 'red' | 'orange' | 'accent';

  /** A request for `useConfirm().confirm()`: the props of ConfirmDialog, with the action it confirms */
  type ConfirmOptions = {
    label: string;
    description?: string;
    confirmLabel?: string;
    confirmIcon?: string;
    confirmVariant?: ButtonVariant;
    challenge?: boolean;
    autofocus?: boolean;
    /** Runs on confirm, with its item in the closure; a throw shows in the dialog */
    onConfirm: () => unknown;
  };

  /** An API error in Laravel's shape, from `extractApiError()`, for ErrorMessage */
  type ApiErrorData = {
    message?: string;
    errors?: Record<string, string[]>;
    /** The API's `Content-Language`, `en` without one */
    language?: string;
    /** The browser was offline when the request failed */
    offline?: boolean;
    /**
     * The first JSON:API error's `code`, why the API refused (`slot_unavailable`),
     * for a page to act on; never shown. Absent without one, and in Laravel's shape.
     */
    code?: string;
    /** The first JSON:API error's `meta` (`{ audit: '<uid>' }`), as the API sent it; absent without one */
    meta?: Record<string, unknown>;
  };

  /** The options of `useApiAction().run()` */
  type ApiActionOptions<T> = {
    /** A green toast after a success: its text, or a function of the answer that gives it */
    success?: string | ((data: T) => string);
    /** A red toast after a failure, with the API's first message. Never from an open modal Dialog or MobileMenu */
    errorToast?: boolean;
    /** Runs after a failure, such as a rollback of a change shown before the answer */
    onError?: (error: unknown) => void;
  };

  /** What `useApiAction().run()` answers; a refused run has no `error` */
  type ApiActionResult<T> =
    { ok: true; data: T } | { ok: false; error?: unknown };

  /** The `meta` of a page of a Laravel API's paged list; `from` and `to` are `null` on an empty page */
  type PaginationMeta = {
    current_page: number;
    from: number | null;
    last_page: number;
    links: { url: string | null; label: string; active: boolean }[];
    path: string;
    per_page: number;
    to: number | null;
    total: number;
  };

  /**
   * An option of Select: any object, whose fields the `value-key`, `label-key`
   * and `disabled-key` props name; `lang` marks a label in another language.
   */
  type SelectOption = { lang?: string; [key: string]: unknown };

  /** An option of CheckboxGroup and RadioGroup, as SelectOption with `disabled` and `hideLabel` fields */
  type GroupOption = {
    lang?: string;
    disabled?: boolean;
    hideLabel?: boolean;
    [key: string]: unknown;
  };

  /** The value of a ComboBox option */
  type ComboBoxValue = string | number | boolean;

  /** What the options function of ComboBox answers: a list, or one page of it */
  type ComboBoxAnswer<T> = T[] | { options: T[]; more?: boolean };

  /** The options function of ComboBox */
  type ComboBoxLoader<T> = (
    query: string,
    context: { signal: AbortSignal; page: number },
  ) => ComboBoxAnswer<T> | Promise<ComboBoxAnswer<T>>;

  type TabOption = {
    value: string;
    label: string;
    disabled?: boolean;
    icon?: string;
  };

  /** A link of NavTabs: a tab of Tabs with a `to` in place of its value */
  type NavTabItem = {
    label: string;
    to: RouteLocationRaw;
    icon?: string;
    /** Dimmed and not followed, such as a page that is not there yet */
    disabled?: boolean;
    /** Current on its own page only, not on the pages below its path */
    exact?: boolean;
  };

  /** An item of a Breadcrumbs trail; the last item is the current page and needs no `to` */
  type BreadcrumbItem = {
    label: string;
    to?: RouteLocationRaw;
    /** The language of the label, when it is not the page's */
    lang?: string;
  };

  type MenuItem = {
    id: string | number;
    label?: string;
    icon?: string;
    iconPos?: 'start' | 'end';
    showArrowIcon?: boolean;
    to?: RouteLocationRaw;
    path?: RouteLocationRaw;
    variant?: ButtonVariant;
    title?: string;
    href?: string;
    size?: string;
    permission?: string;
    feature?: string;
    tooltip?: string;
    tooltipIcon?: string;
    tooltipLabel?: string;
    disabled?: boolean;
    loading?: boolean;
    /** Current on its own page only (the default); `false` also on the pages below its path */
    exact?: boolean;
    /** A line after this item; never after the last item of the list */
    divider?: boolean;
    /**
     * The items that belong together: MenuList draws a line where the group
     * changes between two items, never before the first or after the last
     */
    group?: string;
    external?: boolean;
    download?: boolean;
    hideExternalIcon?: boolean;
    target?: string;
    onClick?: CallableFunction;
    items?: MenuItem[];
  };

  type DialogComponent = InstanceType<typeof Dialog>;
  type ConfirmDialogComponent = InstanceType<typeof ConfirmDialog>;
  type MobileMenuComponent = InstanceType<typeof MobileMenu>;

  /** What `useDialog()` needs of a dialog: Dialog and MobileMenu expose it. */
  type OpenableDialog = {
    openDialog: () => void;
    closeDialog: () => Promise<void>;
    isVisible: boolean;
  };

  /**
   * The keys of `useDialog()`. Empty, so any string is a key; a project that
   * lists its own makes a typo a type error (see `useDialog()`).
   */
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  interface DialogKeys {}

  /** The keys of the layers' own dialogs, valid next to a project's `DialogKeys`. */
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  interface LayerDialogKeys {}

  type DialogKey =
    | (keyof DialogKeys extends never ? string : keyof DialogKeys)
    | keyof LayerDialogKeys;

  type FormComponent = InstanceType<typeof Form>;
  type TextareaComponent = InstanceType<typeof Textarea>;
  type InputComponent = InstanceType<typeof Input>;
  type FileInputComponent = InstanceType<typeof FileInput>;
  type ButtonComponent = InstanceType<typeof Button>;
  type PopoverComponent = InstanceType<typeof Popover>;
  type MarkdownEditorComponent = InstanceType<typeof MarkdownEditor>;
  type TabsComponent = InstanceType<typeof Tabs>;
  type UserMenuComponent = InstanceType<typeof UserMenu>;

  type BaseColor =
    | 'default'
    // Deprecated: a grey Chip renders as the default one
    | 'grey'
    | 'accent'
    | 'red'
    | 'orange'
    | 'yellow'
    | 'green'
    | 'blue'
    | 'purple'
    | 'pink';

  type BorderRadius = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'xxl' | 'full';

  type Size =
    | 'xxxs'
    | 'xxs'
    | 'xs'
    | 'sm'
    | 'md'
    | 'lg'
    | 'xl'
    | 'xxl'
    | 'xxxl'
    | 'xxxxl';

  /** A step of the space scale, `--space-xxs` (0.25rem) to `--space-xxxxl` (4rem) */
  type SpaceSize = Exclude<Size, 'xxxs'>;

  /** A Skeleton's height, 0.25rem (`xxxs`) to 12rem (`xxxxl`): not the space scale */
  type SkeletonSize = Size;

  /** The space around a Divider, `--space-xs` (0.5rem) to `--space-xxl` (2rem) */
  type DividerSize = Extract<Size, 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'xxl'>;

  type FontSize =
    'xxs' | 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'xxl' | 'xxxl' | 'xxxxl';

  type FontWeight = 'regular' | 'medium' | 'semibold' | 'bold' | 'extrabold';

  type ButtonSize = 'xxs' | 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  type ButtonVariant =
    | 'primary'
    | 'secondary'
    | 'ghost'
    | 'ghost-green'
    | 'ghost-red'
    | 'outline'
    | 'outline-green'
    | 'outline-red'
    | 'tab'
    | 'black'
    | '3d'
    | 'white'
    | 'danger'
    | 'link'
    | 'green'
    | 'menu'
    | 'sidebar'
    | 'topbar';

  type ChipVariant = 'flat' | 'outline' | 'soft' | 'solid';

  type TextTransform = 'uppercase' | 'lowercase' | 'capitalize';
  type CalloutVariant = 'solid' | 'outline';
  type CardanLogoForm = 'full' | 'symbol' | 'tile';
  type CardanLogoVariant =
    'auto' | 'color' | 'negative' | 'white' | 'black' | 'purple';
  type TabsVariant = 'default' | 'minimal';
  type InputVariant = 'default' | 'minimal' | '3d';

  type InputSize = 'sm' | 'md' | 'lg';
  type TabsSize = 'xs' | 'sm' | 'md';
  /** The colour of the current tab of Tabs and NavTabs */
  type TabsColor = 'text' | 'green' | 'accent';

  type TableSize = 'xxs' | 'xs' | 'sm' | 'md' | 'lg';

  type ChipSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

  type DialogPosition =
    'inline-start' | 'center' | 'inline-end' | 'block-start' | 'block-end';
  type MobileMenuPosition = 'inline-start' | 'inline-end';
  /** The widths of `useScreenSize()`: 768px, 1024px and 1280px */
  type MobileMenuBreakpoint = 'md' | 'lg' | 'xl';

  /** A link of SkipLink; without a label it reads "Skip to main content" */
  type SkipLinkItem = { href: string; label?: string };

  type DatePickerAriaLabels = {
    toggleOverlay?: string;
    menu?: string;
    input?: string;
    openTimePicker?: string;
    closeTimePicker?: string;
    incrementValue?: (type: 'hours' | 'minutes' | 'seconds') => string;
    decrementValue?: (type: 'hours' | 'minutes' | 'seconds') => string;
    openTpOverlay?: (type: 'hours' | 'minutes' | 'seconds') => string;
    amPmButton?: string;
    openYearsOverlay?: string;
    openMonthsOverlay?: string;
    nextMonth?: string;
    prevMonth?: string;
    nextYear: string;
    prevYear: string;
    day?: ({ value }: { value: Date }) => string;
    weekDay?: (day: number) => string;
    clearInput?: string;
    calendarIcon?: string;
    timePicker?: string;
    monthPicker: (overlay: boolean) => string;
    yearPicker: (overlay: boolean) => string;
    timeOverlay: (type: 'hours' | 'minutes' | 'seconds') => string;
  };

  type VideoMetaData = {
    width?: number;
    height?: number;
    thumbnail_width?: number;
    thumbnail_height?: number;
    title?: string;
    thumbnail_url?: string;
  };
}

/** Cardan UI's settings in a project's `app.config.ts` */
export type CardanConfig = {
  /**
   * First-party hosts (`cdn.example.com`, `https`) or origins a markdown
   * image in MarkdownPreview's safe mode may load from, besides the page's
   * own origin; any other image becomes a link. Never a third party's host:
   * it would learn who reads the text.
   */
  markdownImageHosts: string[];
};

declare module 'nuxt/schema' {
  interface AppConfigInput {
    /** Cardan UI's settings, see `CardanConfig`. */
    cardan?: Partial<CardanConfig>;
  }
}

declare module '#app' {
  interface PageMeta {
    /**
     * The page has parts from edge to edge: the layout renders AppMain without
     * `contained` (`usePageContained()`), and the page wraps its centred parts
     * in PageContainer.
     */
    fullWidth?: boolean;
  }
}
