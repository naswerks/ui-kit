# Roadmap

What the kit doesn't have yet. An item leaves the list in the release that adds it.

## Getting the kit

- **`ng add`,** which installs the package and its peers and adds the stylesheet lines.
- **`ng update` that makes the renames for you.** Today the changelog tells you what to change.
- **A starter project** to try the kit online, and to start a bug report from.
- **A website for the documentation,** with every example live.
- **Proof of where each release came from:** the source and the build behind it.

## Components

- **New options typed into a multi-select,** known as a tags input in other libraries.
- **Removing a chip from a multi-select's trigger** with one click. Today users uncheck it in the list.
- **Vertical tabs,** down the side of a page.
- **Breadcrumbs that collapse in the middle** when they are longer than the line.
- **Tables that fold on a phone.** Today a wide table scrolls sideways in its box.
- **Toasts in another corner,** and a limit on how many show at once.
- **A slider with two handles, and a number input as a component.** Both are under consideration; the
  [number input](docs/components/forms/input.md#number-input) is an example today.
- **An example of a sign-in page.**
- **The kit's text in other languages.** Today it comes in English, and [you add the rest](docs/guide/customize/translate.md).

## Size

- **The examples in a package of their own,** so your install doesn't include them.

## Names, before 1.0

- **A smaller public API.** The components marked `experimental` are finished, moved or removed
  ([Upgrading](docs/guide/get-started/install.md#upgrading)).
- **One word for one idea.** An alert's close button fires `dismiss` and a dialog's fires `closed`. A popover fires
  `nasPopoverOpened` where a tooltip fires `opened`.

## Tests and checks

- **Screen readers.** No component has a published result from NVDA or VoiceOver yet.
  [Accessibility](docs/guide/usage/accessibility.md) says what is checked automatically.
- **Screenshots.** No test compares how a component looks with how it looked before.
- **Test coverage,** as a published number.
- **`htmlToList` in browsers.** That it runs nothing it finds in the HTML is tested in jsdom, not yet in a browser.
- **A strict content security policy on a server-rendered page.** Four components write a style attribute there, and a strict
  policy blocks it until the page hydrates. [Installation](docs/guide/get-started/install.md#supported-versions) lists them.
- **A record of every `data-part`.** One whose name is computed at runtime is not compared between releases.
- **Test harnesses on the CDK's `ComponentHarness`,** alongside the functions of the
  [testing entry](docs/components/utilities/testing.md). Under consideration.
