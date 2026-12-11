# Scheduler Styling

Import the packaged stylesheet once:

```ts
import "weekly-time-scheduler/style.css";
```

All package rules are scoped beneath `.weekly-time-scheduler`. The scheduler inherits the host font and establishes box sizing and table/button reset protection only inside its own root, so it can be used alongside Tailwind Preflight without a Tailwind dependency or configuration entry.

## Theme variables

Override variables on `.weekly-time-scheduler` or on a wrapper-qualified selector.

| Variable | Purpose | Light default |
| --- | --- | --- |
| `--weekly-time-scheduler-accent` | Selected cells and focus | `#2563eb` |
| `--weekly-time-scheduler-border` | Major grid borders | `#d8dee8` |
| `--weekly-time-scheduler-slot-border` | Quarter-hour dividers | `#edf0f5` |
| `--weekly-time-scheduler-surface` | Day-label and grid surface | `#ffffff` |
| `--weekly-time-scheduler-header-surface` | Hour-header surface | `#f1f5f9` |
| `--weekly-time-scheduler-text` | Primary text and shadow basis | `#172033` |
| `--weekly-time-scheduler-header-text` | Hour-header text | `#475569` |
| `--weekly-time-scheduler-unselected` | Unselected cells | `#f8fafc` |
| `--weekly-time-scheduler-hover` | Unselected-cell hover | `#e8eef8` |
| `--weekly-time-scheduler-marked` | Block marked for deletion | `#1c9700` |
| `--weekly-time-scheduler-on-accent` | Handles drawn over accent colors | `#ffffff` |
| `--weekly-time-scheduler-handle` | Move/resize handle surface | Derived from the accent |

## Dark-mode example

The package does not choose how dark mode is activated. Apply overrides using the class or data attribute already used by the host application:

```css
.dark .weekly-time-scheduler {
  --weekly-time-scheduler-accent: #60a5fa;
  --weekly-time-scheduler-border: #334155;
  --weekly-time-scheduler-slot-border: #273449;
  --weekly-time-scheduler-surface: #0f172a;
  --weekly-time-scheduler-header-surface: #111c2f;
  --weekly-time-scheduler-text: #e2e8f0;
  --weekly-time-scheduler-header-text: #cbd5e1;
  --weekly-time-scheduler-unselected: #111827;
  --weekly-time-scheduler-hover: #1e293b;
  --weekly-time-scheduler-marked: #4d9f5d;
  --weekly-time-scheduler-on-accent: #0f172a;
  --weekly-time-scheduler-handle: #93c5fd;
}
```

Theme defaults live in the native `weekly-time-scheduler` cascade layer; structural rules remain unlayered. Normal, unlayered host overrides targeting `.weekly-time-scheduler` win whether loaded before or after the package stylesheet. In a Tailwind 3 application, the override may live in the application's normal CSS entry; no scheduler-specific Tailwind content scanning is required.

Set overrides on the scheduler itself (as above), not just on an ancestor: declarations on the scheduler take precedence over inherited variables. If your overrides use native cascade layers, including Tailwind 4 layers, declare the package layer before your override layer or keep the overrides unlayered.
