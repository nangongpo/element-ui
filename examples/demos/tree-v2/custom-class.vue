<template>
  <div class="tree-v2-demo">
    <el-tree-v2
      :data="data"
      show-checkbox
      :expand-on-click-node="false"
      :props="{ value: 'id', label: 'label', children: 'children', class: customNodeClass }"
      :height="200" />
  </div>
</template>

<script>
export default {
  data() {
    return {
      data: [{ id: 1, label: 'Level one 1', children: [
        { id: 11, label: 'Level two 1-1', special: true, children: [{ id: 111, label: 'Level three 1-1-1' }, { id: 112, label: 'Level three 1-1-2' }] }
      ] }, { id: 2, label: 'Level one 2', special: true, children: [{ id: 21, label: 'Level two 2-1' }, { id: 22, label: 'Level two 2-2' }] },
      { id: 3, label: 'Level one 3', special: true, children: [{ id: 31, label: 'Level two 3-1' }, { id: 32, label: 'Level two 3-2' }] }]
    };
  },
  methods: {
    customNodeClass(data) { return data.special ? 'is-special-node' : ''; }
  }
};
</script>
