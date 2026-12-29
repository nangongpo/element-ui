<template>
  <div class="tree-v2-demo">
    <el-input v-model="query" style="width: 240px" placeholder="Please enter keyword" @input="filterTree" />
    <el-tree-v2
      ref="tree"
      :filter-method="filterMethod"
      :data="data"
      :props="props"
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
      data: createData(5),
      query: '',
      props: { value: 'id', label: 'label', children: 'children' }
    };
  },
  methods: {
    filterTree(query) { this.$refs.tree.filter(query); },
    filterMethod(query, data) { return data.label.includes(query); }
  }
};
</script>
