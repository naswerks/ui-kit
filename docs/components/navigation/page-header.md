---
title: 'Page header'
description: 'The title of a page, with breadcrumbs, badges and buttons.'
order: 2
keywords:
  - 'header'
  - 'title'
  - 'breadcrumbs'
  - 'page title'
  - 'actions'
  - 'back'
api:
  - 'NasPageHeader'
  - 'NasBreadcrumb'
slots:
  - name: '[page-badges]'
    desc: 'Badges next to the title.'
  - name: '[page-actions]'
    desc: 'The main button. Put the others in the `#more` template.'
  - name: '[page-subheader]'
    desc: 'A line of text under the title.'
parts:
  - name: 'header-trail'
    desc: 'The breadcrumbs.'
  - name: 'header-badges'
    desc: 'The badges next to the title.'
  - name: 'header-back'
    desc: 'The back link on phones.'
  - name: 'header-back-button'
    desc: 'The back button on larger screens.'
  - name: 'header-fold'
    desc: 'The More menu on phones.'
  - name: 'header-fold-trigger'
    desc: 'The button that opens the More menu.'
  - name: 'header-fold-panel'
    desc: 'The list of buttons in the More menu.'
testIds:
  - name: '{id}'
    desc: 'The title, or its rename button when renamable.'
  - name: '{id}-input'
    desc: 'The rename input.'
  - name: '{id}-back'
    desc: 'The back link or button.'
  - name: '{id}-more'
    desc: 'The More button.'
classnames:
  component:
    - class: 'breadcrumbs'
      desc: 'A row of links to the pages above the current one.'
kind: 'part'
since: '0.1.0'
card:
  example: 'page-header-actions'
  scale: 0.8
---

> [!NOTE]
> For a title alone, an `<h1>` is enough. Use the page header when the title has breadcrumbs, a back link, badges or buttons. Put the main
> button in `[page-actions]` and the others in an `<ng-template #more>`. On phones, the others move into a More menu.

> [!NOTE]
> For breadcrumbs, pass a list of labels and routes, such as `/orders?status=open`. Start each route with `/`. Leave the route out of the last
> one, because that's the current page. Set `back` to show one link back to the last breadcrumb that has a route, in place of the
> breadcrumbs.

## Title

```example
page-header-title-only
```

## Breadcrumbs

```example
page-header-breadcrumbs
```

## Smaller title

```example
page-header-md
```

## Rename in place

Click the title to rename it. Set `renameBusy` while you save the new name. Without it, the input closes right away and can't show a
`renameRefusal`.

```example
page-header-renamable
```

## Buttons

Make the window narrower to see the other buttons move into the More menu.

```example
page-header-actions
```

## Breadcrumbs on their own

The page header has breadcrumbs built in. To show them anywhere else, use daisyUI's `breadcrumbs` class in a `<nav>`.

```example
class-breadcrumbs-trail
```

Leave the link off the last item and give it `aria-current="page"`, because that's the current page. In your app, use `routerLink` on each
link. [daisyUI's breadcrumbs](https://daisyui.com/components/breadcrumbs/) shows how to add icons.

## Keyboard

Tab moves through the breadcrumbs, the title if it can be renamed, and the buttons. Enter opens the More menu, and Escape closes it.

## Accessibility

The title is an `<h1>`. Set `level` to change it. The breadcrumbs are a `<nav>` named "Breadcrumb", and the current page is marked with
`aria-current`. On phones, there is only a link to the parent page.
