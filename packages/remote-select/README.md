# Remote Select

组件基于 `el-select`，默认使用本地选项。开启 `remote` 和 `filterable` 后可以输入关键词搜索。开启 `cache` 后，相同 `cache-key` 的组件共享内存中的查询结果和解析选项，刷新页面后缓存清空。

```vue
<el-remote-select
  v-model="value"
  remote
  filterable
  cache
  cache-key="city"
  :remote-method="remoteMethod"
/>
```

支持单选、多选、同步或异步方法、字段级查询缓存和默认值回显：

```vue
<el-remote-select
  v-model="cityIds"
  remote
  filterable
  cache
  cache-key="city"
  multiple
  collapse-tags
  :options="[{ value: 'sh', label: '上海' }]"
  :remote-method="remoteMethod"
/>
```

## 选中值与搜索结果

远程模式下，下拉列表仅展示当前搜索结果。即使已有选中项，搜索无结果时仍显示空状态，搜索失败时可点击重试。输入框和多选标签保留已选名称。更新选项名称不会覆盖正在输入的关键词。

请确保绑定值与选项值的类型一致。数字 `1` 与字符串 `"1"` 分别匹配和缓存。使用对象时，请保持 `value-key` 指向的标识字段类型一致。切换 `cache-key` 会清除旧范围的回显并重新匹配，绑定值由业务方维护。

单选和多选均支持修改对象的标识字段，例如 `user.profile.id`。同一轮更新同时切换 `cache-key`、绑定值和本地选项时，按最新值执行一次回显。首次加载仍同步处理已有选项。

关键词不足 `min-query-length` 时不请求，也不显示“暂无数据”。组件销毁、切换数据范围或切换远程模式会取消等待中的输入任务。切换模式还会重置本次搜索，保留绑定值和缓存。

## remoteMethod

相同 `cache-key` 的组件只共享已完成的结果。并发搜索都未命中时，各组件独立发起请求，切换关键词或销毁组件只取消自己的请求。部门、租户等筛选条件影响结果时，应将它们包含在 `cache-key` 中。

组件完整渲染接口返回的选项。为避免创建过多 `el-option`，请在业务请求中设置合适的返回条数。下面的 50 仅为示例。

```js
function remoteMethod(query, { signal, cancelToken }) {
  return axios.get('/city', {
    params: { keyword: query, pageSize: 50 },
    signal,
    cancelToken
  }).then(response => response.data.list.map(item => ({
    value: item.id,
    label: item.name
  })))
}
```

普通搜索返回选项数组，也可以直接同步返回数组：

```js
const remoteMethod = query => query ? [
  { value: 'sh', label: '上海' }
] : [];
```

组件会在新查询、重试和销毁时取消旧请求，同时兼容 Axios 的 `signal` 与 `cancelToken`。

## resolveValue

`remoteMethod` 只负责关键词搜索，不能用于根据默认绑定值查询详情。默认值没有对应选项时，使用 `resolveValue`：

```js
function resolveValue(values, { cacheKey, valueKey, signal, cancelToken }) {
  return cityApi.getByIds(values, {
    cacheKey,
    valueKey,
    signal,
    cancelToken
  }).then(list => list.map(item => ({
    value: item.id,
    label: item.name
  })));
}
```

`values` 是待解析的默认值数组；返回值可以是选项数组，也可以是解析为选项数组的 Promise。

### 部分值无法回显时

例如，`resolveValue([1, 2, 3])` 只返回了 1 和 3 的选项。组件保留这两项的名称和全部绑定值，并显示解析错误及重试按钮。启用缓存时，已返回的选项仍然可以复用。此次只触发 `resolve-error(error, [2])`，其中 `error.code` 为 `INCOMPLETE_RESOLUTION`。合法的空数组也按此规则处理。

点击重试或调用 `retryResolve()` 时，只请求当前仍缺失的值。搜索、无关的缓存写入或增加其他选中值不会自动重试失败项。后续选项或缓存补齐缺失值、移除缺失的选中值后，错误提示自动消失。切换 `cache-key` 或 `value-key` 时重新匹配。

### 选项和缓存更新

组件跟踪选项的顶层字段及 `value-key` 指向的标识。可以直接修改已有的 `label`、`disabled` 等响应式字段。插槽读取的嵌套业务字段仍能响应更新，单独修改嵌套文案不会同步刷新整份缓存。若需要将嵌套数据同步到其他实例，请替换对应的顶层字段或选项对象。

同一命名空间中的组件仍会收到 `cache-change`。只有变更涉及当前选中值时，才读取受影响的选项并更新回显。

更新选项名称或禁用状态时，关联查询缓存同步更新，不延长有效期。清空缓存或失效指定关键词后，已发出的请求仍可返回并用于展示，但不能重新写入已失效的缓存。失效单个选项后，旧解析请求仍可缓存其他有效选项。旧搜索如果包含该值，将跳过整条查询的缓存写入。

## 插槽

组件提供 `option` 和 `empty` 两个 Vue 2 插槽：

```vue
<el-remote-select remote filterable cache cache-key="city" :remote-method="remoteMethod">
  <template slot="option" slot-scope="{ option }">
    <span>{{ option.label }}</span>
    <small>{{ option.description }}</small>
  </template>
  <template slot="empty">
    <span>没有匹配结果</span>
  </template>
</el-remote-select>
```

`option` 插槽参数为 `{ option }`。请求失败时，`empty` 插槽不会覆盖内置错误信息和重试按钮。

## API

除以下属性外，其他 `el-select` 属性和事件会继续透传。组件默认按本地 `el-select` 工作；开启 `remote` 后才进行远程关键词搜索。

| 参数 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| cache-key | String | '' | `cache=true` 时必填且必须稳定唯一；`cache=false` 时可省略 |
| remote-method | Function(query, { signal, cancelToken }) | null | `remote=true` 时的关键词搜索方法；本地模式可省略 |
| remote | Boolean | false | 是否开启远程搜索；设置为 true 后需要提供 remote-method |
| filterable | Boolean | false | 是否允许输入过滤；透传给 el-select |
| resolve-value | Function(values, { cacheKey, valueKey, signal, cancelToken }) | — | 默认值解析方法 |
| options | Array | [] | 本地选项，同时用于默认值回显 |
| cache-option-size | Number | 20 | 每个缓存键最多缓存的独立解析选项数量，必须为正整数 |
| value-key | String | value | 对象值比较字段 |
| cache | Boolean | false | 是否启用缓存 |
| cache-empty-query | Boolean | false | 是否缓存空查询；默认不读写空查询缓存，设置为 true 后缓存空查询结果 |
| cache-ttl | Number | 300000 | 查询结果有效期，单位毫秒，0 表示不过期。独立解析选项仅受容量限制 |
| cache-size | Number | 20 | 每个缓存键最多缓存的关键词查询数量，必须为正整数 |
| min-query-length | Number | 0 | 最小搜索长度 |
| error-text | String | 加载失败 | 关键词搜索失败提示 |
| retry-text | String | 重试 | 关键词搜索重试按钮文字 |
| resolve-error-text | String | 默认值加载失败 | 默认值解析失败提示 |
| resolve-retry-text | String | 重试 | 默认值解析重试按钮文字 |
| no-data-text | String | 暂无数据 | 无数据提示 |

| 事件 | 参数 | 说明 |
| --- | --- | --- |
| success | query, options | 搜索请求成功，结果不包含额外的回显选项 |
| cache-hit | query, options | 命中已完成的查询结果，跳过搜索请求 |
| remote-error | error, query | 关键词搜索失败 |
| resolve-success | values, options | 默认值解析成功 |
| resolve-error | error, values | 解析失败或结果不完整，values 仅包含本次仍未解析的值 |
| cache-change | change | 当前缓存发生变化。一次批量解析写入最多触发一次 `option-set` 通知 |

`input`、`change`、`visible-change`、`clear`、`blur` 和 `focus` 等
`el-select` 事件以及其他 `el-select` 属性会继续透传。

实例方法：`search(query)` 发起搜索；`clearCache()` 清除当前缓存；`invalidateCache(query)` 清除指定关键词缓存；`invalidateOption(value)` 清除指定解析选项缓存；`getCacheStats()` 获取当前缓存统计；`getCacheList()` 获取关键词缓存列表；`focus()`、`blur()`、`toggleMenu()`、`selectOption()` 和 `handleClose()` 代理 `el-select` 的对应方法。解析失败时可用 `retryResolve()` 重试，必要时可用 `cancelResolve()` 取消解析请求。

请求失败时清空本次查询选项，保留已选值回显；历史缓存不删除，也不会直接作为本次失败查询的结果展示。

该组件目前只提供包内直接引用，不加入 `src/index.js` 和 `components.json`：

```js
import RemoteSelect from 'packages/remote-select'
```
