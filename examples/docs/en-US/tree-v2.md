## Tree V2 Virtualized Tree

Tree V2 uses a fixed-height virtual list to render large tree data sets. It supports expanding, checking, filtering, custom node content, and programmatic scrolling.

:::tip

Set an explicit numeric `height` when using virtualization. The default node height is `26`, and it can be customized with `item-size`.

:::

### Basic usage

The basic example renders 40 root nodes and demonstrates that only the visible range is rendered.

:::demo tree-v2/basic
:::

### Checkable tree

Use `show-checkbox` to enable checkboxes. Parent and child nodes are linked by default; use `check-strictly` to make them independent.

:::demo tree-v2/checkbox
:::

### Disabled nodes

Map the disabled field with `props.disabled`. Disabled nodes remain visible but cannot be checked.

:::demo tree-v2/disabled
:::

### Default expanded and checked

Use `default-expanded-keys` and `default-checked-keys` for the initial state.

:::demo tree-v2/default-state
:::

### Custom node content

The default slot receives `{ node, data }`. `data` is the original item and `node` contains Tree V2 metadata such as `key`, `level`, and `isLeaf`.

:::demo tree-v2/custom-node
:::

### Custom node class

Use `props.class` with a string or a function that returns a class name for each node.

Click the arrow to expand, since `expand-on-click-node` is false. Use the checkbox to select.

:::demo tree-v2/custom-class
:::

### Custom node icon

The default slot exposes `node.isLeaf` and `node.expanded`, so the icon can reflect the node state.

:::demo tree-v2/custom-icon
:::

### Filtering and scrolling

Provide `filter-method` and call `filter(value)` through the component ref. Matching branches are expanded automatically. Use `scrollToNode(key, strategy)` to locate a node.

:::demo tree-v2/filter
:::

### Instance methods

Tree V2 exposes `getNode`, `setData`, `setExpandedKeys`, `setCheckedKeys`, `getCheckedNodes`, `filter`, `scrollToNode`, and `scrollTo`.
