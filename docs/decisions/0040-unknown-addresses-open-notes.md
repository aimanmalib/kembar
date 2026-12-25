# 0040: Unknown addresses open Notes

Status: accepted (2026-12-25)

## Context

An unknown address showed the notes but kept the wrong address, and no entry in
the drawer was marked. A label that does not exist showed an empty label view.

## Decision

1. An unknown address, and a label that does not exist, are replaced by `/`. The
   entry is replaced in the history, so Back goes to the page before it.
2. Labels are checked once the stored notes are loaded, not before.
3. The label view remembers the label it shows. When that label is renamed, here
   or in another tab, the view moves to the new address. When it is deleted, it
   opens Notes. The "Edit labels" dialog no longer changes the address itself.

## Consequences

- An old link to a renamed label opens Notes, not the label under its new name:
  old names are not stored.
- We did not observe what the studied product does with such addresses, so this
  is our own choice and no parity item counts it.
