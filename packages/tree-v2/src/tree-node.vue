<template>
  <div
    class="el-tree-node"
    :class="[{ 'is-expanded': expanded, 'is-current': current, 'is-focusable': !disabled, 'is-checked': !disabled && checked }, nodeClass]"
    role="treeitem"
    tabindex="-1"
    :aria-expanded="expanded"
    :aria-disabled="disabled"
    :aria-checked="checked"
    :data-key="node.key"
    @click.stop="handleClick"
    @contextmenu="handleContextMenu"
    @drop.stop="handleDrop">
    <div
      class="el-tree-node__content"
      :style="{ paddingLeft: (node.level - 1) * indent + 'px', height: itemSize + 'px' }">
      <i
        v-if="(!node.isLeaf || !hiddenExpandIcon) && (!icon || typeof icon === 'string')"
        class="el-tree-node__expand-icon"
        :class="[icon || 'el-icon-arrow-right', { expanded: !node.isLeaf && expanded, 'is-leaf': node.isLeaf, 'is-hidden': hiddenExpandIcon }]"
        @click.stop="handleExpandIconClick" />
      <component
        v-else-if="!node.isLeaf || !hiddenExpandIcon"
        :is="icon"
        class="el-tree-node__expand-icon"
        :class="{ expanded: !node.isLeaf && expanded, 'is-leaf': node.isLeaf, 'is-hidden': hiddenExpandIcon }"
        @click.native.stop="handleExpandIconClick" />
      <el-checkbox
        v-if="showCheckbox"
        :value="checked"
        :indeterminate="indeterminate"
        :disabled="disabled"
        @input="handleCheckChange"
        @click.native.stop />
      <span v-if="!customContent" class="el-tree-node__label">{{ node.label }}</span>
      <slot v-else :node="node" :data="node.data" />
    </div>
  </div>
</template>

<script>
import ElCheckbox from 'element-ui/packages/checkbox/src/checkbox.vue';

export default {
  name: 'ElTreeNode',
  components: { ElCheckbox },
  props: {
    node: { type: Object, required: true },
    expanded: Boolean,
    checked: Boolean,
    indeterminate: Boolean,
    showCheckbox: Boolean,
    disabled: Boolean,
    current: Boolean,
    hiddenExpandIcon: Boolean,
    itemSize: { type: Number, default: 26 },
    indent: { type: Number, default: 16 },
    nodeClass: [String, Array, Object],
    customContent: Boolean,
    icon: [String, Object, Function]
  },
  methods: {
    handleClick(event) { this.$emit('click', this.node, event); },
    handleDrop(event) { this.$emit('drop', this.node, event); },
    handleContextMenu(event) { this.$emit('contextmenu', event, this.node); },
    handleExpandIconClick() { if (!this.node.isLeaf) this.$emit('toggle', this.node); },
    handleCheckChange(value) { this.$emit('check', this.node, value); }
  }
};
</script>
