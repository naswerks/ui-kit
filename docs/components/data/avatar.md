---
title: 'Avatar'
description: "Shows a person's picture, or their initials if there isn't one."
order: 10
keywords:
  - 'avatar'
  - 'initials'
  - 'profile picture'
  - 'user'
api:
  - 'NasAvatar'
parts:
  - name: 'avatar'
    desc: 'The avatar.'
  - name: 'avatar-initials'
    desc: 'The initials, shown when there is no picture.'
testIds:
  - name: '{id}'
    desc: 'The picture, or the initials.'
kind: 'part'
since: '0.4.0'
card:
  example: 'avatar-initials'
---

## Initials

The initials come from the first and last word of the name.

```example
avatar-initials
```

## Sizes

There are three sizes. The last one has a picture that failed to load, so it shows the initials.

```example
avatar-sizes
```

## Accessibility

Screen readers hear the person's name, whether there's a picture or not.
