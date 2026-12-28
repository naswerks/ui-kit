---
title: 'File upload'
description: 'Lets users drop files or choose them, and checks them before you upload.'
order: 9
keywords:
  - 'file drop'
  - 'upload'
  - 'drag and drop'
  - 'file input'
  - 'attachments'
api:
  - 'NasFileDrop'
  - 'NasFileProgress'
  - 'NasFileRefusal'
parts:
  - name: 'file-drop'
    desc: 'The drop area.'
  - name: 'file-drop-choose'
    desc: 'The button that opens the file picker.'
  - name: 'file-drop-hint'
    desc: 'The text that says which files are allowed.'
  - name: 'file-drop-progress'
    desc: 'The list of files being uploaded.'
  - name: 'file-drop-upload'
    desc: 'One file being uploaded, with its progress bar.'
  - name: 'file-drop-refused'
    desc: 'The files that were rejected, with the reason.'
testIds:
  - name: '{id}'
    desc: 'The button.'
  - name: '{id}-refused'
    desc: 'The files that were rejected.'
classnames:
  component:
    - class: 'file-input'
      desc: 'A native file input.'
kind: 'part'
since: '0.4.0'
card:
  example: 'file-drop-import'
  scale: 0.9
---

> [!NOTE]
> The component doesn't upload anything itself. It checks files against `accept`, `maxSize` and `maxFiles`, then gives you the good ones in
> `added` and the rest in `refused`. To show upload progress, set `progress` to a list of `{ file, value }`, with the value as a percentage, and
> remove a file from it when it's done. Set `hint` to tell users which files are allowed.

> [!TIP]
> Computers don't always agree on a file's type. Add the file extension too, as in `accept=".csv,text/csv"`.

## Single file

This one accepts one spreadsheet up to 50 MB. Try a different type of file to see the error.

```example
file-drop-import
```

## Multiple files

This one accepts up to five files at a time and shows the progress of each.

```example
file-drop-attachments
```

## File input

A native file input with daisyUI's `file-input` class.

```example
class-file-input
```

Use it when a button that opens the file picker is enough. For drag and drop, progress or checking file types and sizes, use the component
above. [daisyUI's file input](https://daisyui.com/components/file-input/) lists every color and size.

## Keyboard

Tab moves to the button. Enter or Space opens the file picker.

## Accessibility

Screen readers hear your `hint`, the progress of each upload, and any file that was rejected.
