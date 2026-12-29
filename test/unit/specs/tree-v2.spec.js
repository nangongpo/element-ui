import TreeV2 from 'element-ui/packages/tree-v2';
import { createTest, createVue, destroyVM, wait } from '../util';

const data = [
  { id: 1, label: 'Root 1', children: [{ id: 11, label: 'Child 1' }, { id: 12, label: 'Child 2' }] },
  { id: 2, label: 'Root 2', children: [{ id: 21, label: 'Child 3' }] }
];

describe('TreeV2', () => {
  let vm;

  afterEach(() => { if (vm) destroyVM(vm); vm = null; });

  it('renders a virtualized tree and expands nodes on click', async() => {
    vm = createVue({
      components: { TreeV2 },
      template: '<tree-v2 ref="tree" :data="data" :height="52" :item-size="26" :default-expanded-keys="[1]" />',
      data: () => ({ data })
    }, true);
    await wait(0);
    expect(vm.$el.classList.contains('el-tree')).to.equal(true);
    expect(vm.$el.querySelectorAll('[role="treeitem"]').length).to.equal(4);
    expect(vm.$el.textContent).to.contain('Root 1');
    vm.$el.querySelector('.el-tree-node__expand-icon').click();
    await wait(0);
    expect(vm.$refs.tree.flattenTree.map(node => node.key)).to.deep.equal([1, 2]);
    vm.$el.querySelector('.el-tree-node__expand-icon').click();
    await wait(0);
    expect(vm.$refs.tree.flattenTree.map(node => node.key)).to.deep.equal([1, 11, 12, 2]);
    vm.$refs.tree.collapseNode(1);
    await wait(0);
    expect(vm.$refs.tree.flattenTree.map(node => node.key)).to.deep.equal([1, 2]);
  });

  it('keeps user changes when a parent re-renders with equivalent default keys', async() => {
    vm = createVue({
      template: `<div>{{ message }}<el-tree-v2 ref="tree" :data="data" show-checkbox
        :default-expanded-keys="[1]" :default-checked-keys="[11]"
        @node-click="message = $event.label" @check="message = 'checked'" /></div>`,
      data: () => ({ data, message: '' })
    }, true);
    vm.$el.querySelector('[data-key="2"] .el-tree-node__label').click();
    await wait(0);
    expect(vm.$el.textContent).to.contain('Child 3');
    vm.$el.querySelector('[data-key="21"] .el-checkbox__inner').click();
    await wait(0);
    expect(vm.$refs.tree.getCheckedKeys(true)).to.include(21);
  });

  it('forwards node-drop with the data, tree node and original event', () => {
    vm = createTest(TreeV2, { data }, true);
    const listener = sinon.spy();
    vm.$on('node-drop', listener);
    const event = new DragEvent('drop', { bubbles: true });
    vm.$el.querySelector('.el-tree-node__label').dispatchEvent(event);
    expect(listener.calledOnce).to.equal(true);
    expect(listener.firstCall.args).to.deep.equal([data[0], vm.getNode(1), event]);
  });

  it('supports checked state, half checked state, and public methods', async() => {
    vm = createTest(TreeV2, { data, height: 200, showCheckbox: true, defaultCheckedKeys: [11] }, true);
    await wait(0);
    expect(vm.getCheckedKeys()).to.deep.equal([11]);
    expect(vm.getHalfCheckedKeys()).to.deep.equal([1]);
    vm.setChecked(12, true);
    expect(vm.getCheckedKeys()).to.include(1);
    expect(vm.getCheckedNodes().map(node => node.id)).to.include(11);
    vm.setCurrentKey(12);
    expect(vm.getCurrentNode().id).to.equal(12);
  });

  it('scrolls to the first row for collapsed and filtered targets like Element Plus', async() => {
    const rows = Array.from({ length: 50 }, (_, id) => ({ id, label: String(id) }));
    rows[0].children = [{ id: 100, label: 'Child' }];
    vm = createTest(TreeV2, {
      data: rows, height: 100, itemSize: 20,
      filterMethod: (query, row) => row.id !== query
    }, true);
    const viewport = vm.$el.querySelector('.el-tree__virtual-list');
    vm.scrollTo(300);
    await wait(0);
    expect(viewport.scrollTop).to.equal(300);
    vm.scrollToNode(100);
    await wait(0);
    expect(viewport.scrollTop).to.equal(0);
    expect(vm.getNode(0).expanded).to.equal(false);
    vm.filter(100);
    await wait(0);
    vm.scrollTo(300);
    await wait(0);
    expect(viewport.scrollTop).to.equal(300);
    vm.scrollToNode(100, 'center');
    await wait(0);
    expect(viewport.scrollTop).to.equal(0);
    vm.scrollToNode(35, 'start');
    await wait(0);
    expect(viewport.scrollTop).to.equal(700);
    vm.scrollToNode(999);
    await wait(0);
    expect(viewport.scrollTop).to.equal(700);
    vm.scrollToNode(0, 'start');
    await wait(0);
    expect(viewport.scrollTop).to.equal(0);
  });

  it('filters nodes and forwards the node slot', async() => {
    vm = createVue({
      components: { TreeV2 },
      template: `<tree-v2 ref="tree" :data="data" :height="200" :filter-method="filterMethod">
        <template slot-scope="scope"><span class="custom-node">{{ scope.data.label }}</span></template>
      </tree-v2>`,
      data: () => ({ data }),
      methods: { filterMethod(value, node) { return node.label.indexOf(value) > -1; } }
    }, true);
    expect(vm.$el.querySelector('.custom-node').textContent).to.equal('Root 1');
    vm.$refs.tree.filter('Child 3');
    await wait(0);
    expect(vm.$el.textContent).to.contain('Child 3');
    expect(vm.$el.textContent).to.not.contain('Root 1');
  });
});

describe('TreeV2 demos', () => {
  const demos = require.context('../../../examples/demos/tree-v2', false, /\.vue$/);
  let vm;
  afterEach(() => destroyVM(vm));

  demos.keys().forEach(file => {
    it('renders and interacts with ' + file, async() => {
      vm = createTest(demos(file).default, true);
      const find = selector => vm.$el.querySelector(selector);
      const click = async selector => {
        find(selector).click();
        await wait(0);
      };
      const custom = file === './custom-class.vue';
      const defaults = file === './default-state.vue';
      const arrow = '.el-tree-node__expand-icon';
      const child = custom ? '[data-key="11"]' : '[data-key="node-1-1"]';
      expect(find('[role="treeitem"]').textContent).to.contain(custom ? 'Level one 1' : 'node-1');
      if (defaults) {
        expect(find(child + ' input').checked).to.equal(true);
        await click(arrow);
      }
      expect(find(child)).to.equal(null);
      await click(arrow);
      expect(find(child)).to.exist;
      await click('.el-tree-node__content');
      if (!custom) {
        expect(find(child)).to.equal(null);
        await click('.el-tree-node__content');
      }
      expect(find(child)).to.exist;
      if (custom) expect(find(child + '.is-special-node')).to.exist;
      if (file === './custom-icon.vue') expect(find('.el-icon-folder-opened')).to.exist;
      if (file === './custom-node.vue') expect(find(child).textContent).to.contain('[ElementPlus]');
      if (file === './filter.vue') {
        const input = find('input');
        input.value = 'node-3-1-1-1';
        input.dispatchEvent(new Event('input'));
        await wait(0);
        expect(find(child)).to.equal(null);
        expect(find('.el-tree').textContent).to.contain(input.value);
      }
      if (custom || defaults || file === './checkbox.vue' || file === './disabled.vue') {
        const box = child + ' .el-checkbox__inner';
        await click(box);
        expect(find(child + ' input').checked).to.equal(!defaults);
        await click(box);
        expect(find(child + ' input').checked).to.equal(defaults);
      }
      if (file === './disabled.vue') {
        expect(find('[data-key="node-1-2"] input').disabled).to.equal(true);
        await click('[data-key="node-2"] .el-tree-node__label');
        expect(find('[data-key="node-2-1"]')).to.exist;
      }
      if (file === './checkbox.vue') {
        await click(child + ' .el-tree-node__label');
        await click('[data-key="node-1-1-1"] .el-tree-node__label');
        await click('[data-key="node-1-1-1-1"] .el-tree-node__label');
        expect(find('[data-key="node-1-1-1-1"] input').checked).to.equal(true);
        expect(vm.$el.querySelectorAll('.is-indeterminate').length).to.equal(3);
      }
    });
  });
});
