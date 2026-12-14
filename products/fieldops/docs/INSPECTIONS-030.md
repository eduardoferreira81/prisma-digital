# FieldOps 0.3 — Conditional inspections

In the template editor, a field can use a simple condition based on an earlier choice, or a group of up to eight conditions. Select **All (AND)** or **Any (OR)** explicitly. Supported rules depend on the controller's input type:

- Numeric: equals, different, greater/less and inclusive variants, present or absent.
- Yes/No, Pass/Fail or Not applicable: equals, different, present or absent.
- Notes, text and associated photos: present or absent.

Assign a section name to apply the same section group to all fields with that name. The section group can only depend on fields before the section begins. A field with its own conditions must pass both the section group and its field group. Earlier-only constraints prevent cycles. A hidden controller never satisfies another rule, not even "absent." Zero and No are answers, not missing values. Blank text and empty photo selections are absent.

Hidden answers are cleared by the form and not persisted by the inspection engine. Required applies only while a field is shown. Customer-facing fields cannot depend on internal-only answers, and external reports exclude internal answers and photos. Reusing a self-contained section remaps its field references; the editor refuses to copy sections with dependencies outside the section rather than changing their meaning. Templates and completed inspection snapshots retain their revisions; earlier single-choice templates continue to work.

Verification: `node --test tests/inspection-{020,030}.test.mjs`; `CHROME_EXECUTABLE=/path/to/chrome node --test qa/inspection-{020,030}-browser.cjs`. The advanced journey uses a Linux Chromium renderer with the actual disk store through a test transport; it is not a Windows installation, native-dialog or device test.
