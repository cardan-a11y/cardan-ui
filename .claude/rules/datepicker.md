---
paths:
  - "app/components/{DatePicker,Popover,FocusLoop}.vue"
  - "test/components/DatePicker.test.ts"
  - "test/browser/datepicker.spec.ts"
---

# DatePicker

- **DatePicker** wraps Vue DatePicker, an external library with known accessibility flaws. Fix them through the library's configuration (props, events, slots) or, where it offers none, inside the wrapper itself, like DatePicker's own input in the library's `dp-input` slot. Never work around them in another component (Popover, FocusLoop, a project); a flaw the wrapper cannot fix is reported and left.
