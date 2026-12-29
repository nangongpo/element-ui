<template>
  <div
    class="el-tree"
    :class="{ 'el-tree--highlight-current': highlightCurrent }"
    role="tree">
    <fixed-size-list
      v-if="flattenTree.length"
      ref="list"
      class-name="el-tree__virtual-list"
      :data="flattenTree"
      :total="flattenTree.length"
      :height="height"
      :item-size="itemSize"
      :perf-mode="perfMode"
      :scrollbar-always-on="scrollbarAlwaysOn">
      <template slot-scope="scope">
        <tree-node
          :key="scope.item.key"
          :node="scope.item"
          :style="scope.style"
          :expanded="scope.item.expanded"
          :show-checkbox="showCheckbox"
          :checked="isChecked(scope.item)"
          :indeterminate="isIndeterminate(scope.item)"
          :disabled="isDisabled(scope.item)"
          :current="isCurrent(scope.item)"
          :hidden-expand-icon="isForceHiddenExpandIcon(scope.item)"
          :item-size="itemSize"
          :indent="indent"
          :node-class="getNodeClass(scope.item)"
          :custom-content="!!$scopedSlots.default"
          :icon="icon"
          @click="handleNodeClick"
          @toggle="toggleExpand"
          @check="handleNodeCheck"
          @drop="handleNodeDrop"
          @contextmenu="handleNodeContextMenu">
          <template v-if="$scopedSlots.default" slot="default" slot-scope="nodeScope">
            <slot :node="nodeScope.node" :data="nodeScope.data" />
          </template>
        </tree-node>
      </template>
    </fixed-size-list>
    <div v-else class="el-tree__empty-block">
      <slot name="empty"><span class="el-tree__empty-text">{{ emptyText || t('el.tree.emptyText') }}</span></slot>
    </div>
  </div>
</template>

<script>
/* eslint-disable no-undef */
import FixedSizeList from 'element-ui/packages/virtual-list/src/components/fixed-size-list';
import { t } from 'element-ui/src/locale';
import { valueEquals } from 'element-ui/src/utils/util';
import TreeNode from './tree-node.vue';

export default {
  name: 'ElTreeV2',
  components: { FixedSizeList, TreeNode },
  props: {
    data: { type: Array, default: () => [] },
    emptyText: String,
    height: { type: Number, default: 200 },
    props: { type: Object, default: () => ({ children: 'children', label: 'label', disabled: 'disabled', value: 'id', class: '' }) },
    highlightCurrent: Boolean,
    showCheckbox: Boolean,
    defaultCheckedKeys: { type: Array, default: () => [] },
    checkStrictly: Boolean,
    defaultExpandedKeys: { type: Array, default: () => [] },
    indent: { type: Number, default: 16 },
    itemSize: { type: Number, default: 26 },
    icon: [String, Object, Function],
    expandOnClickNode: { type: Boolean, default: true },
    checkOnClickNode: Boolean,
    checkOnClickLeaf: { type: Boolean, default: true },
    currentNodeKey: [String, Number],
    accordion: Boolean,
    filterMethod: Function,
    perfMode: { type: Boolean, default: true },
    scrollbarAlwaysOn: Boolean
  },
  data() {
    return {
      tree: { treeNodes: [], treeNodeMap: new Map(), levelTreeNodeMap: new Map(), maxLevel: 0 },
      expandedKeys: new Set(),
      checkedKeys: new Set(),
      indeterminateKeys: new Set(),
      hiddenKeys: new Set(),
      hiddenExpandIconKeys: new Set(),
      currentKey: this.currentNodeKey,
      treeVersion: 0
    };
  },
  computed: {
    flattenTree() {
      // Referencing the version makes Set/Map mutations observable in Vue 2.
      this.treeVersion;
      const result = [];
      const walk = nodes => (nodes || []).forEach(node => {
        if (this.hiddenKeys.has(node.key)) return;
        result.push(node);
        if (node.children && this.expandedKeys.has(node.key)) walk(node.children);
      });
      walk(this.tree.treeNodes);
      return result;
    }
  },
  watch: {
    data: { immediate: true, handler(value) { this.setData(value); } },
    // Inline arrays are recreated on parent renders. Only reapply changed defaults.
    defaultExpandedKeys(value, previous) {
      if (value === previous || !valueEquals(value, previous)) this.setExpandedKeys(value);
    },
    defaultCheckedKeys(value, previous) {
      if (value === previous || !valueEquals(value, previous)) this.setCheckedKeys(value);
    },
    currentNodeKey(value) { this.currentKey = value; }
  },
  methods: {
    t,
    bump() { this.treeVersion += 1; },
    getKey(data) { return data && data[this.props.value || 'id']; },
    getChildren(data) { return data && data[this.props.children || 'children']; },
    getLabel(data) { return data && data[this.props.label || 'label']; },
    getDisabled(data) { return !!(data && data[this.props.disabled || 'disabled']); },
    getNodeClass(node) {
      const value = this.props.class;
      if (typeof value === 'function') return value(node.data, node);
      return value;
    },
    createTree(data) {
      const treeNodeMap = new Map();
      const levelTreeNodeMap = new Map();
      let maxLevel = 0;
      const traverse = (items, level, parent) => (items || []).map(raw => {
        const node = { key: this.getKey(raw), level, data: raw, label: this.getLabel(raw), disabled: this.getDisabled(raw), parent };
        const children = this.getChildren(raw);
        node.isLeaf = !children || !children.length;
        node.children = children && children.length ? traverse(children, level + 1, node) : undefined;
        node.expanded = this.expandedKeys.has(node.key);
        treeNodeMap.set(node.key, node);
        if (!levelTreeNodeMap.has(level)) levelTreeNodeMap.set(level, []);
        levelTreeNodeMap.get(level).push(node);
        maxLevel = Math.max(maxLevel, level);
        return node;
      });
      return { treeNodes: traverse(data, 1), treeNodeMap, levelTreeNodeMap, maxLevel };
    },
    setData(data) {
      this.tree = this.createTree(data || []);
      this.setExpandedKeys(this.defaultExpandedKeys || []);
      this.setCheckedKeys(this.defaultCheckedKeys || []);
      this.bump();
    },
    getNode(data) {
      if (data && typeof data === 'object' && data.data && data.key !== undefined && data.level !== undefined) return data;
      const key = data && typeof data === 'object' ? this.getKey(data) : data;
      return this.tree.treeNodeMap.get(key);
    },
    isDisabled(node) { return !!node.disabled; },
    isCurrent(node) { return this.currentKey !== undefined && this.currentKey !== null && this.currentKey === node.key; },
    isChecked(node) { this.treeVersion; return this.checkedKeys.has(node.key); },
    isIndeterminate(node) { this.treeVersion; return this.indeterminateKeys.has(node.key); },
    isForceHiddenExpandIcon(node) { this.treeVersion; return this.hiddenExpandIconKeys.has(node.key); },
    setExpandedKeys(keys) {
      this.expandedKeys = new Set();
      (keys || []).forEach(key => {
        let node = this.tree.treeNodeMap.get(key);
        while (node) { this.expandedKeys.add(node.key); node.expanded = true; node = node.parent; }
      });
      this.tree.treeNodeMap.forEach(node => { node.expanded = this.expandedKeys.has(node.key); });
      this.bump();
    },
    expandNode(node) {
      node = this.getNode(node);
      if (!node) return;
      if (this.accordion) this.tree.levelTreeNodeMap.get(node.level).forEach(sibling => { if (sibling !== node) { sibling.expanded = false; this.expandedKeys.delete(sibling.key); } });
      this.expandedKeys.add(node.key); node.expanded = true; this.bump(); this.$emit('node-expand', node.data, node);
    },
    collapseNode(node) {
      node = this.getNode(node);
      if (!node) return;
      this.expandedKeys.delete(node.key); node.expanded = false; this.bump(); this.$emit('node-collapse', node.data, node);
    },
    toggleExpand(node) { this.expandedKeys.has(node.key) ? this.collapseNode(node) : this.expandNode(node); },
    handleNodeClick(node, event) {
      this.$emit('node-click', node.data, node, event);
      if (!this.isCurrent(node)) { this.currentKey = node.key; this.$emit('current-change', node.data, node); }
      if (this.expandOnClickNode && !node.isLeaf) this.toggleExpand(node);
      if (this.showCheckbox && (this.checkOnClickNode || node.isLeaf && this.checkOnClickLeaf) && !node.disabled) this.toggleCheckbox(node, !this.isChecked(node), true);
    },
    handleNodeContextMenu(event, node) { this.$emit('node-contextmenu', event, node.data, node); },
    handleNodeDrop(node, event) { this.$emit('node-drop', node.data, node, event); },
    handleNodeCheck(node, checked) { this.toggleCheckbox(node, checked, true); },
    updateCheckedKeys() {
      if (!this.showCheckbox || this.checkStrictly) return;
      const checked = this.checkedKeys;
      const half = new Set();
      for (let level = this.tree.maxLevel; level >= 1; level--) {
        (this.tree.levelTreeNodeMap.get(level) || []).forEach(node => {
          if (!node.children) return;
          const active = node.children.filter(child => !child.disabled);
          if (!active.length) return;
          const all = active.every(child => checked.has(child.key));
          const some = active.some(child => checked.has(child.key) || half.has(child.key));
          if (all) checked.add(node.key); else checked.delete(node.key);
          if (some && !all) half.add(node.key);
        });
      }
      this.indeterminateKeys = half;
    },
    toggleCheckbox(node, checked, emitEvent = true, immediateUpdate = true, deep) {
      const toggle = (item, value) => {
        if (item.disabled) return;
        value ? this.checkedKeys.add(item.key) : this.checkedKeys.delete(item.key);
        if (!this.checkStrictly || deep) (item.children || []).forEach(child => toggle(child, value));
      };
      toggle(node, checked);
      if (immediateUpdate) this.updateCheckedKeys();
      this.bump();
      if (emitEvent) {
        const info = { checkedKeys: this.getCheckedKeys(), checkedNodes: this.getCheckedNodes(), halfCheckedKeys: this.getHalfCheckedKeys(), halfCheckedNodes: this.getHalfCheckedNodes() };
        this.$emit('check', node.data, info); this.$emit('check-change', node.data, checked);
      }
    },
    setCheckedKeys(keys) {
      this.checkedKeys = new Set(); this.indeterminateKeys = new Set();
      (keys || []).forEach(key => { const node = this.tree.treeNodeMap.get(key); if (node) this.toggleCheckbox(node, true, false, false); });
      this.updateCheckedKeys(); this.bump();
    },
    setChecked(key, checked, deep) { const node = this.getNode(key); if (node) this.toggleCheckbox(node, checked, false, true, deep); },
    getCheckedKeys(leafOnly) { this.treeVersion; return Array.from(this.checkedKeys).filter(key => { const node = this.tree.treeNodeMap.get(key); return node && (!leafOnly || node.isLeaf); }); },
    getCheckedNodes(leafOnly) { return this.getCheckedKeys(leafOnly).map(key => this.tree.treeNodeMap.get(key).data); },
    getHalfCheckedKeys() { this.treeVersion; return Array.from(this.indeterminateKeys); },
    getHalfCheckedNodes() { return this.getHalfCheckedKeys().map(key => this.tree.treeNodeMap.get(key).data); },
    filter(query) {
      if (typeof this.filterMethod !== 'function') throw new Error('[TreeV2] filterMethod is required when filter');
      this.hiddenKeys = new Set(); this.hiddenExpandIconKeys = new Set();
      const expand = new Set(); const walk = (nodes, family) => (nodes || []).forEach(node => {
        const next = family.concat(node); const matched = !!this.filterMethod(query, node.data, node);
        if (matched) next.forEach(item => expand.add(item.key));
        (node.children || []).length ? walk(node.children, next) : null;
        if (!expand.has(node.key)) this.hiddenKeys.add(node.key); else if (node.children && node.children.every(child => this.hiddenKeys.has(child.key))) this.hiddenExpandIconKeys.add(node.key);
      });
      walk(this.tree.treeNodes, []); this.expandedKeys = expand; this.tree.treeNodeMap.forEach(node => { node.expanded = expand.has(node.key); }); this.bump();
    },
    scrollToNode(key, strategy) {
      const node = this.getNode(key);
      if (!node || !this.$refs.list) return;
      this.$refs.list.scrollToItem(this.flattenTree.indexOf(node), strategy || 'auto');
    },
    scrollTo(offset) { if (this.$refs.list) this.$refs.list.scrollTo(offset); },
    getCurrentNode() { const node = this.tree.treeNodeMap.get(this.currentKey); return node && node.data; },
    getCurrentKey() { return this.currentKey; },
    setCurrentKey(key) { this.currentKey = key; }
  }
};
</script>
