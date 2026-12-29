## Tree V2 虚拟化树形控件

虚拟树可以流畅地展示大量数据。

### 基础用法

展示基本的树形结构。

:::demo tree-v2/basic
:::

### 可选择的虚拟树

适用于需要选择层级时使用。

:::demo tree-v2/checkbox
:::

:::tip

开启 `show-checkbox` 后，默认可以点击叶节点进行勾选，因为 `check-on-click-leaf` 默认为 `true`。

:::

### 禁用复选框

可以禁用节点的复选框。

在 `props` 中指定 `disabled` 字段。示例中设置了 `disabled: true` 的节点无法点击复选框。

:::demo tree-v2/disabled
:::

### 默认扩展和默认检查

初始化时可以指定展开或选中的节点。

使用 `default-expanded-keys` 指定默认展开的节点，使用 `default-checked-keys` 指定默认选中的节点。

:::demo tree-v2/default-state
:::

### 自定义节点内容

可以自定义节点内容，在节点中添加按钮、图标等。

:::demo tree-v2/custom-node
:::

### 自定义节点类

可以为节点自定义类名。

:::demo tree-v2/custom-class
:::

### 自定义图标

根据节点的 `expanded` 和 `isLeaf` 属性，可以为叶节点、展开的节点和折叠的节点显示不同的图标。

:::demo tree-v2/custom-icon
:::

### 树节点过滤

设置 `filter-method` 后，调用树实例的 `filter` 方法并传入关键字，即可过滤节点。

:::demo tree-v2/filter
:::

### TreeV2 API

#### TreeV2 Attributes

| 属性名 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| data | 用于生成树的节点数据 | `array` | — |
| empty-text | 没有数据时显示的提示文字 | `string` | — |
| [props](#props) | 节点字段映射，见下表 | `object` | — |
| highlight-current | 高亮当前节点 | `boolean` | false |
| expand-on-click-node | 点击节点可展开或折叠。设为 `false` 时只能点击箭头操作 | `boolean` | true |
| check-on-click-node | 点击节点时切换勾选状态 | `boolean` | false |
| check-on-click-leaf | 点击叶节点时切换勾选状态 | `boolean` | true |
| default-expanded-keys | 初始展开节点的 key 列表 | `array` | — |
| show-checkbox | 显示节点复选框 | `boolean` | false |
| check-strictly | 启用复选框时，父子节点的勾选状态互不影响 | `boolean` | false |
| default-checked-keys | 初始勾选节点的 key 列表 | `array` | — |
| current-node-key | 当前节点的 key | `string` / `number` | — |
| filter-method | 筛选节点的回调。返回 `true` 表示匹配，返回 `false` 表示不匹配 | `(query: string, data: TreeNodeData, node: TreeNode) => boolean` | — |
| indent | 每层节点的水平缩进量，单位为像素 | `number` | 16 |
| icon | 自定义节点展开图标 | `string` / `Component` | — |
| item-size | 单个节点的高度，单位为像素 | `number` | 26 |
| scrollbar-always-on | 保持滚动条可见 | `boolean` | false |
| height | 树的可视区域高度，单位为像素 | `number` | 200 |

#### props

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| value | 节点标识字段，其值必须在整棵树中唯一 | `string` | id |
| label | 用作节点文本的字段 | `string` | label |
| children | 保存子节点列表的字段 | `string` | children |
| disabled | 控制复选框禁用状态的字段 | `string` | disabled |
| class | 节点的自定义类名或返回类名的函数 | `string` / `(data: TreeNodeData, node: TreeNode) => string` | — |

#### TreeV2 Exposes

| 方法 | 说明 | 参数 |
| --- | --- | --- |
| filter | 按关键字筛选树，隐藏不匹配的分支 | `(query: string)` |
| getCheckedNodes | 返回已勾选节点的数据。传入 `true` 时仅返回叶节点 | `(leafOnly?: boolean)` |
| getCheckedKeys | 返回已勾选节点的 key。传入 `true` 时仅返回叶节点的 key | `(leafOnly?: boolean)` |
| setCheckedKeys | 用 key 列表指定勾选的节点 | `(keys: TreeKey[])` |
| setChecked | 切换指定节点的勾选状态。`deep`控制是否递归处理子节点 | `(key: TreeKey, checked: boolean, deep?: boolean)` |
| setExpandedKeys | 用 key 列表指定展开的节点 | `(keys: TreeKey[])` |
| getHalfCheckedNodes | 返回所有半选节点的数据 | — |
| getHalfCheckedKeys | 返回所有半选节点的 key | — |
| getCurrentKey | 返回当前节点的 key。未选中时返回 `undefined` | — |
| getCurrentNode | 返回当前节点的数据。未选中时返回 `undefined` | — |
| setCurrentKey | 指定与 key 对应的节点为当前节点 | `(key: TreeKey)` |
| getNode | 根据节点标识或原始数据查找节点 | `(data: TreeKey | TreeNodeData)` |
| expandNode | 展开传入的节点 | `(node: TreeNode)` |
| collapseNode | 收起传入的节点 | `(node: TreeNode)` |
| setData | 手动更新树数据，适合大数据量场景 | `(data: TreeData)` |
| scrollTo | 滚动到指定的垂直偏移量 | `(offset: number)` |
| scrollToNode | 按指定的对齐策略滚动到目标节点 | `(key: TreeKey, strategy?: 'auto' | 'smart' | 'center' | 'start' | 'end')` |

#### TreeV2 Events

| 名称 | 说明 | 类型 |
| --- | --- | --- |
| node-click | 点击节点时触发 | `(data: TreeNodeData, node: TreeNode, e: MouseEvent)` |
| node-drop | 在节点上放下拖动项时触发 | `(data: TreeNodeData, node: TreeNode, e: DragEvent)` |
| node-contextmenu | 右键点击节点时触发 | `(e: Event, data: TreeNodeData, node: TreeNode)` |
| check-change | 点击复选框后，返回节点数据与勾选状态 | `(data: TreeNodeData, checked: boolean)` |
| check | 点击复选框后，返回节点数据与整棵树的勾选结果 | `(data: TreeNodeData, info: { checkedKeys: TreeKey[], checkedNodes: TreeData, halfCheckedKeys: TreeKey[], halfCheckedNodes: TreeData })` |
| current-change | 切换当前节点时触发 | `(data: TreeNodeData, node: TreeNode)` |
| node-expand | 展开节点时触发 | `(data: TreeNodeData, node: TreeNode)` |
| node-collapse | 收起节点时触发 | `(data: TreeNodeData, node: TreeNode)` |

#### TreeV2 Slots

| 插槽名 | 描述 | 类型 |
| --- | --- | --- |
| default | 自定义节点的显示内容，接收 `node` 和 `data` | `object` |
| empty | 自定义无数据时的显示内容 | — |

### 类型声明

```ts
type TreeNodeData = Record<string, any>
type TreeKey = string | number
type TreeData = TreeNodeData[]

interface TreeNode {
  key: TreeKey
  level: number
  parent?: TreeNode
  children?: TreeNode[]
  data: TreeNodeData
  disabled: boolean
  label: string
  isLeaf: boolean
  expanded: boolean
}
```
