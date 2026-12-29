<template>
  <div class="tree-v2-demo">
    <el-tree-v2
      :data="data"
      :props="props"
      :height="200">
      <template slot-scope="{ node }">
        <i class="el-icon--left"
          :class="node.isLeaf ? 'el-icon-document' : (node.expanded ? 'el-icon-folder-opened' : 'el-icon-folder')"></i>
        <span class="tree-v2-demo__prefix" :class="{ 'is-leaf': node.isLeaf }">[ElementPlus]</span>
        <span>{{ node.label }}</span>
      </template>
    </el-tree-v2>
  </div>
</template>

<script>
function createData(count, depth = 1, prefix = 'node') {
  return Array.from({ length: count }, (_, index) => {
    const id = `${prefix}-${index + 1}`;
    return {
      id,
      label: id,
      children: depth < 4 ? createData(3, depth + 1, id) : undefined
    };
  });
}

export default {
  data() {
    return {
      data: createData(40),
      props: { value: 'id', label: 'label', children: 'children' }
    };
  }
};
</script>
