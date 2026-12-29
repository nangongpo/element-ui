<template>
  <div class="tree-v2-demo">
    <el-tree-v2
      :data="data"
      :props="props"
      show-checkbox
      :default-expanded-keys="defaultExpandedKeys"
      :default-checked-keys="defaultCheckedKeys"
      :height="200" />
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
      defaultExpandedKeys: ['node-1'],
      defaultCheckedKeys: ['node-1-1'],
      props: { value: 'id', label: 'label', children: 'children' }
    };
  }
};
</script>
