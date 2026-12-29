import Vue from 'vue';
import { expect } from 'chai';
import RemoteSelect from 'packages/remote-select';
import cache, { RemoteSelectCache } from 'packages/remote-select/src/cache/index';
import { createTest, createVue, destroyVM } from '../util';

Vue.component(RemoteSelect.name, RemoteSelect);

describe('RemoteSelect', () => {
  let vm;
  afterEach(() => { if (vm) destroyVM(vm); vm = null; cache.clear(); });
  const mount = propsData => { vm = createTest(RemoteSelect, { cache: true, remote: true, ...propsData }, true); return vm; };

  describe('Select compatibility', () => {
    it('renders local options and echoes the default value', async() => {
      const component = createTest(RemoteSelect, {
        value: 'sh',
        options: [{ value: 'sh', label: '上海' }]
      }, true);
      vm = component;
      await Vue.nextTick();
      expect(component.remote).to.equal(false);
      expect(component.filterable).to.equal(false);
      expect(component.renderedOptions[0].label).to.equal('上海');
    });

    it('forwards select props and supports filterable mode', async() => {
      const component = createTest(RemoteSelect, {
        filterable: true,
        multiple: true,
        options: [{ value: 'sh', label: '上海' }]
      }, true);
      vm = component;
      await Vue.nextTick();
      expect(component.filterable).to.equal(true);
      expect(component.multiple).to.equal(true);
      expect(component.$refs.select).to.exist;
    });

    it('forwards select events and renders option and empty slots', async() => {
      const events = [];
      const host = createVue({
        components: { RemoteSelect },
        data: () => ({ selected: '', options: [{ value: 'a', label: 'A' }] }),
        template: '<el-remote-select ref="remote" v-model="selected" :options="options" filterable @focus="onFocus"><template slot="option" slot-scope="scope"><span class="custom-option">{{ scope.option.label }}</span></template><template slot="empty"><span class="custom-empty">empty</span></template></el-remote-select>',
        methods: { onFocus() { events.push('focus'); } }
      }, true);
      vm = host;
      await Vue.nextTick();
      expect(host.$el.querySelector('.custom-option')).to.exist;
      host.$refs.remote.$emit('focus');
      expect(events).to.deep.equal(['focus']);
    });

    it('forwards select methods', () => {
      const component = createTest(RemoteSelect, {}, true);
      vm = component;
      expect(component.focus()).to.equal(undefined);
    });
  });

  describe('RemoteSelect features', () => {

    it('normalizes queries and synchronous remote options', async() => {
      let calls = 0;
      const component = mount({ cacheKey: 'sync', remoteMethod: query => { calls++; return [{ value: query, label: 1 }]; } });
      await component.search(123);
      expect(calls).to.equal(1);
      expect(component.remoteOptions[0].label).to.equal('1');
      await component.search(null);
      expect(component.lastQuery).to.equal('');
    });

    it('keeps the input empty when the bound value is an empty string', async() => {
      const component = mount({
        value: '',
        cacheKey: 'empty-value',
        filterable: true,
        remoteMethod: () => [{ value: 1, label: '选项1' }]
      });
      expect(component.value).to.equal('');
      expect(component.$refs.select.selectedLabel).to.equal('');
      expect(component.$refs.select.$refs.reference.$el.querySelector('input').value)
        .to.equal('');
      await component.search('');
      await Vue.nextTick();
      expect(component.$refs.select.selectedLabel).to.equal('');
      expect(component.$refs.select.$refs.reference.$el.querySelector('input').value)
        .to.equal('');
    });

    it('keeps an empty form value when rendered inside el-form', async() => {
      const host = createVue({
        data: () => ({
          form: { value: '' },
          options: []
        }),
        methods: {
          remoteMethod: () => Promise.resolve([{ value: 1, label: '选项1' }])
        },
        template: `
          <el-form :model="form">
            <el-form-item prop="value">
              <el-remote-select
                ref="select"
                v-model="form.value"
                :options="options"
                cache
                cache-key="form-value"
                remote
                filterable
                :remote-method="remoteMethod"
              />
            </el-form-item>
          </el-form>
        `
      }, true);
      vm = host;
      await Vue.nextTick();
      expect(host.form.value).to.equal('');
      expect(host.$refs.select.$refs.select.selectedLabel).to.equal('');
      expect(host.$el.querySelector('input').value).to.equal('');
    });

    it('fully disables cache reads, writes and cache-change events when cache is false', async() => {
      cache.set('cache-disabled', 'q', [{ value: 'cached', label: 'Cached' }], 20, 'value');
      let calls = 0;
      const component = mount({ cache: false, cacheKey: 'cache-disabled', remoteMethod: () => { calls++; return [{ value: 'fresh', label: 'Fresh' }]; } });
      let cacheChanges = 0;
      component.$on('cache-change', () => { cacheChanges++; });
      await component.search('q');
      expect(calls).to.equal(1);
      expect(component.remoteOptions[0].value).to.equal('fresh');
      expect(component.getCacheStats()).to.deep.equal({ size: 0, querySize: 0, resolvedSize: 0 });
      expect(component.getCacheList()).to.deep.equal([]);
      cache.set('cache-disabled', 'other', [{ value: 'other', label: 'Other' }], 20, 'value');
      await Vue.nextTick();
      expect(cacheChanges).to.equal(0);
      expect(component.invalidateCache('q')).to.equal(false);
      expect(component.invalidateOption('fresh')).to.equal(false);
    });

    it('does not read or write the empty query cache by default', async() => {
      const component = mount({ cacheKey: 'empty-default', remoteMethod: () => [{ value: 'all', label: 'All' }] });
      cache.set('empty-default', '', [{ value: 'cached', label: 'Cached' }], 20, 'value');
      await component.search('');
      expect(component.remoteOptions[0].value).to.equal('all');
      expect(component.getCacheList().some(item => item.query === '')).to.equal(true);
      expect(component.getCacheList().find(item => item.query === '').options[0].value).to.equal('cached');
    });

    it('reads and writes the empty query cache when enabled', async() => {
      let calls = 0;
      const component = mount({ cacheKey: 'empty-enabled', cacheEmptyQuery: true, remoteMethod: () => { calls++; return [{ value: 'all', label: 'All' }]; } });
      await component.search('');
      await component.search('');
      expect(calls).to.equal(1);
      expect(component.remoteOptions[0].value).to.equal('all');
    });

    it('allows cache=false without cacheKey but throws when cache=true has no cacheKey', async() => {
      const component = mount({ cache: false, remoteMethod: () => [{ value: 'fresh', label: 'Fresh' }] });
      await component.search('q');
      expect(component.remoteOptions[0].value).to.equal('fresh');
      let error;
      const previousHandler = Vue.config.errorHandler;
      Vue.config.errorHandler = exception => { error = exception; };
      try {
        createTest(RemoteSelect, { cache: true, remoteMethod: () => [] }, true);
      } catch (exception) {
        error = exception;
      }
      Vue.config.errorHandler = previousHandler;
      expect(error.message).to.contain('cacheKey is required when cache is true');
    });

    it('supports Promise methods and rejects invalid options', async() => {
      const component = mount({ cacheKey: 'promise', remoteMethod: () => Promise.resolve([{ value: 'a', label: 'A' }]) });
      await component.search('a');
      expect(component.remoteOptions).to.have.length(1);
      const invalid = mount({ cacheKey: 'invalid', remoteMethod: () => [{ label: 'missing value' }] });
      await invalid.search('a');
      expect(invalid.error).to.equal(true);
    });

    it('resolves missing bound values and uses options first', async() => {
      const calls = [];
      const component = mount({
        value: ['1', '2'],
        multiple: true,
        options: [
          { value: '1', label: 'one' },
          { value: '3', label: 'unused' }
        ],
        cacheKey: 'resolve',
        remoteMethod: () => [{ value: '4', label: 'search result' }],
        resolveValue: values => {
          calls.push(values);
          return Promise.resolve([{ value: '2', label: 'two' }]);
        }
      });
      await Vue.nextTick();
      await component.resolveRequest;
      expect(calls).to.deep.equal([['2']]);
      expect(component.selectedOptions.map(option => option.label)).to.include('two');

      await component.search('search');
      expect(component.renderedOptions.map(option => option.value)).to.deep.equal(['4']);
      expect(component.$refs.select.selected.map(item => item.currentLabel)).to.deep.equal(['one', 'two']);
    });

    it('supports synchronous resolveValue and resolves all missing multiple values', async() => {
      const calls = [];
      const component = mount({ value: ['a', 'b'], multiple: true, cacheKey: 'resolve-sync', options: [], remoteMethod: () => [], resolveValue: values => { calls.push(values.slice()); return values.map(value => ({ value, label: value.toUpperCase() })); } });
      await Vue.nextTick();
      expect(calls).to.deep.equal([['a', 'b']]);
      expect(component.selectedOptions.map(option => option.value)).to.have.members(['a', 'b']);
      expect(component.resolveError).to.equal(false);
    });

    it('uses option cache before resolveValue and reindexes when valueKey changes', async() => {
      let calls = 0;
      const component = mount({ value: { id: 1 }, cacheKey: 'resolve-cache', valueKey: 'id', remoteMethod: () => [], resolveValue: () => { calls++; return [{ value: { id: 1 }, label: 'resolved' }]; } });
      await Vue.nextTick();
      expect(calls).to.equal(1);
      component.value = { id: 1 };
      await Vue.nextTick();
      expect(calls).to.equal(1);
      const local = new RemoteSelectCache();
      local.setOption('reindex', { value: { id: 1, code: 7 }, label: 'item' }, 'id', 20);
      local.reindex('reindex', 'code');
      expect(local.getOption('reindex', { code: 7 }, 'code').label).to.equal('item');
    });

    it('cancels stale resolve requests and accepts options that arrive later', async() => {
      let rejectOld;
      let calls = 0;
      const component = mount({ value: 'old', cacheKey: 'resolve-cancel', options: [], remoteMethod: () => [], resolveValue: values => { calls++; if (calls === 1) return new Promise((resolve, reject) => { rejectOld = reject; }); return [{ value: values[0], label: 'new' }]; } });
      await Vue.nextTick();
      component.value = 'new';
      await Vue.nextTick();
      expect(calls).to.equal(2);
      expect(component.selectedOptions.some(option => option.label === 'new')).to.equal(true);
      const errors = [];
      component.$on('resolve-error', error => errors.push(error));
      rejectOld(new Error('late failure'));
      await Vue.nextTick();
      expect(component.resolveError).to.equal(false);
      expect(errors).to.have.length(0);
      component.options = [{ value: 'missing', label: 'now local' }];
      component.value = 'missing';
      await Vue.nextTick();
      expect(component.resolveError).to.equal(false);
    });

    it('matches objects by valueKey and overwrites option cache entries', () => {
      const local = new RemoteSelectCache();
      local.setOption('objects', { value: { id: 1 }, label: 'old' }, 'id', 20);
      local.setOption('objects', { value: { id: 1 }, label: 'new' }, 'id', 20);
      expect(local.getOption('objects', { id: 1 }, 'id').label).to.equal('new');
      expect(local.stats('objects', 0).resolvedSize).to.equal(1);
    });

    it('keeps query and option capacities independent and preserves duplicates', () => {
      const local = new RemoteSelectCache();
      local.set('capacity', 'q', [{ value: 1, label: 'a' }, { value: 1, label: 'b' }], 1, 'value');
      local.setOption('capacity', { value: 2, label: 'resolved' }, 'value', 1);
      expect(local.peek('capacity', 'q', 0)).to.have.length(2);
      expect(local.stats('capacity', 0).querySize).to.equal(1);
      expect(local.stats('capacity', 0).resolvedSize).to.equal(1);
    });

    it('enforces both capacities when limits change and releases expired query references', async() => {
      const local = new RemoteSelectCache();
      local.set('resize', 'a', [{ value: 'a', label: 'A' }], 20, 'value');
      local.set('resize', 'b', [{ value: 'b', label: 'B' }], 20, 'value');
      local.setOption('resize', { value: 'x', label: 'X' }, 'value', 20);
      local.setOption('resize', { value: 'y', label: 'Y' }, 'value', 20);
      local.enforce('resize', 1, 1);
      expect(local.stats('resize', 0).querySize).to.equal(1);
      expect(local.stats('resize', 0).resolvedSize).to.equal(1);
      await new Promise(resolve => setTimeout(resolve, 5));
      expect(local.peek('resize', 'b', 1)).to.equal(undefined);
      expect(local.getOption('resize', 'b', 'value')).to.equal(undefined);
    });

    it('isolates listener failures and invalidates query and option entries', () => {
      const local = new RemoteSelectCache();
      const events = [];
      local.subscribe('events', () => { throw new Error('listener'); });
      local.subscribe('events', change => events.push(change.type));
      local.set('events', 'q', [{ value: '1', label: 'one' }], 20, 'value');
      local.setOption('events', { value: '2', label: 'two' }, 'value', 20);
      expect(local.invalidate('events', 'q')).to.equal(true);
      expect(local.invalidateOption('events', '2', 'value')).to.equal(true);
      expect(events).to.include('set');
      expect(events).to.include('option-set');
      expect(events).to.include('invalidate');
      expect(events).to.include('option-invalidate');
    });

    it('keeps active cache subscriptions after clearing a namespace', () => {
      const events = [];
      const unsubscribe = cache.subscribe('clear-subscription', change => {
        events.push(change.type);
      });
      cache.set(
        'clear-subscription',
        'before-clear',
        [{ value: 'before', label: 'Before' }],
        20,
        'value'
      );
      cache.clear('clear-subscription');
      cache.set(
        'clear-subscription',
        'after-clear',
        [{ value: 'after', label: 'After' }],
        20,
        'value'
      );
      unsubscribe();
      expect(events).to.deep.equal(['set', 'clear', 'set']);
    });

    it('does not cache rejected requests and supports retry', async() => {
      let attempts = 0;
      const component = mount({ cacheKey: 'retry', remoteMethod: () => { attempts++; return attempts === 1 ? Promise.reject(new Error('network')) : [{ value: 'ok', label: 'OK' }]; } });
      await component.search('x');
      expect(component.error).to.equal(true);
      await component.retry();
      expect(component.error).to.equal(false);
      expect(component.remoteOptions[0].value).to.equal('ok');
    });

    it('normalizes boundary inputs and honors minQueryLength', async() => {
      const calls = [];
      const component = mount({ cacheKey: 'search-boundary', minQueryLength: 2, remoteMethod: (query, context) => { calls.push([query, context]); return [{ value: query, label: query }]; } });
      component.handleRemoteMethod(null);
      component.handleRemoteMethod(1);
      await Vue.nextTick();
      expect(calls).to.have.length(0);
      component.handleRemoteMethod({ toString: () => 'abc' });
      await Vue.nextTick();
      expect(calls).to.have.length(1);
      expect(calls[0][0]).to.equal('abc');
      expect(calls[0][1]).to.have.keys('cacheKey', 'valueKey', 'signal', 'cancelToken');
      expect(component.loading).to.equal(false);
    });

    it('allows only the newest request to update state and cache', async() => {
      const pending = {};
      const component = mount({ cacheKey: 'race', remoteMethod: query => new Promise(resolve => { pending[query] = resolve; }) });
      const oldRequest = component.search('old');
      const newRequest = component.search('new');
      pending.old([{ value: 'old', label: 'old' }]);
      await oldRequest;
      expect(component.remoteOptions).to.deep.equal([]);
      pending.new([{ value: 'new', label: 'new' }]);
      await newRequest;
      expect(component.remoteOptions[0].value).to.equal('new');
      expect(component.getCacheList().map(item => item.query)).to.deep.equal(['new']);
    });

    it('emits remote-error, keeps selected display and retries successfully', async() => {
      let fail = true;
      const errors = [];
      const component = mount({ value: 'selected', cacheKey: 'search-error', options: [{ value: 'selected', label: 'Selected' }], remoteMethod: () => fail ? Promise.reject(new Error('network')) : [{ value: 'result', label: 'Result' }] });
      component.$on('remote-error', (error, query) => errors.push([error.message, query]));
      await component.search('q');
      expect(component.error).to.equal(true);
      expect(component.renderedOptions).to.have.length(0);
      expect(component.$refs.select.selectedLabel).to.equal('Selected');
      expect(component.getCacheStats().querySize).to.equal(0);
      fail = false;
      await component.retry();
      expect(errors[0]).to.deep.equal(['network', 'q']);
      expect(component.error).to.equal(false);
    });

    it('isolates queries and resolved options between cache instances', () => {
      cache.set('city', 'query', [{ value: '1', label: 'one' }], 20, 'value');
      cache.setOption('city', { value: '2', label: 'two' }, 'value', 20);
      const fresh = new RemoteSelectCache();
      expect(fresh.peek('city', 'query', 0)).to.equal(undefined);
      expect(fresh.getOption('city', '2', 'value')).to.equal(undefined);
    });

    it('reuses queries after remount and fetches again after clearing memory', async() => {
      let calls = 0;
      const props = {
        cacheKey: 'cities',
        remoteMethod: query => [{ value: query, label: String(++calls) }]
      };
      const first = mount(props);
      await first.search('q');
      destroyVM(first);
      const second = mount(props);
      await second.search('q');
      expect(calls).to.equal(1);
      expect(second.remoteOptions[0].label).to.equal('1');
      second.clearCache();
      await second.search('q');
      expect(calls).to.equal(2);
      expect(second.remoteOptions[0].label).to.equal('2');
    });

    it('retains standalone resolved options after the last component unmounts', async() => {
      let calls = 0;
      const props = {
        cacheKey: 'standalone',
        value: '1',
        remoteMethod: () => [],
        resolveValue: () => {
          calls++;
          return [{ value: '1', label: 'one' }];
        }
      };
      const first = mount(props);
      await Vue.nextTick();
      destroyVM(first);
      const second = mount(props);
      await Vue.nextTick();
      expect(calls).to.equal(1);
      expect(second.selectedOptions[0].label).to.equal('one');
      destroyVM(second);
      cache.clear();
      mount(props);
      await Vue.nextTick();
      expect(calls).to.equal(2);
    });

    it('switches cache namespaces and cancels the old request', async() => {
      const pending = [];
      const host = createVue({
        components: { RemoteSelect },
        data: () => ({ key: 'old' }),
        template: '<el-remote-select ref="remote" remote cache :cache-key="key" :remote-method="remoteMethod" />',
        methods: { remoteMethod: () => new Promise(resolve => pending.push(resolve)) }
      }, true);
      vm = host;
      const remote = host.$refs.remote;
      const request = remote.search('q');
      expect(remote.loading).to.equal(true);
      host.key = 'new';
      await Vue.nextTick();
      expect(remote.cacheKey).to.equal('new');
      expect(remote.loading).to.equal(false);
      expect(remote.getCacheStats().querySize).to.equal(0);
      pending[0]([{ value: 'old', label: 'old' }]);
      await request;
      expect(remote.remoteOptions).to.deep.equal([]);
    });

    it('ignores results that arrive after component destruction', async() => {
      let resolveRequest;
      const component = mount({ cacheKey: 'destroy', remoteMethod: () => new Promise(resolve => { resolveRequest = resolve; }) });
      const request = component.search('q');
      destroyVM(component);
      resolveRequest([{ value: 'late', label: 'late' }]);
      await request;
      expect(component.remoteOptions).to.deep.equal([]);
    });

    it('runs concurrent queries independently and shares only completed results', async() => {
      const pending = [];
      const props = {
        remote: true,
        cache: true,
        cacheKey: 'independent',
        remoteMethod: () => new Promise(resolve => pending.push(resolve))
      };
      const first = mount(props);
      const second = createTest(RemoteSelect, props, true);
      try {
        const a = first.search('q');
        const b = second.search('q');
        expect(pending).to.have.length(2);
        pending[0]([{ value: 1, label: 'A' }]);
        await a;
        expect(first.loading).to.equal(false);
        expect(second.loading).to.equal(true);
        pending[1]([{ value: 2, label: 'B' }]);
        await b;
        await first.search('q');
        expect(pending).to.have.length(2);
        expect(first.remoteOptions[0].label).to.equal('B');
      } finally {
        destroyVM(second);
      }
    });

    it('resolves falsy values once and keeps display options out of search events', async() => {
      const changes = [];
      const unsubscribe = cache.subscribe('falsy', change => changes.push(change.type));
      const calls = [];
      const component = mount({
        cacheKey: 'falsy',
        multiple: true,
        value: [0, false],
        resolveValue: values => {
          calls.push(values);
          return values.map(value => ({ value, label: String(value) }));
        },
        remoteMethod: () => [{ value: 'x', label: 'X' }]
      });
      unsubscribe();
      expect(calls).to.deep.equal([[0, false]]);
      expect(changes).to.deep.equal(['option-set']);
      expect(component.selectedOptions.map(item => item.value)).to.deep.equal([0, false]);
      const events = [];
      component.$on(['success', 'cache-hit'], (query, options) => events.push(options.length));
      await component.search('x');
      await component.search('x');
      expect(events).to.deep.equal([1, 1]);
      expect(component.renderedOptions.map(item => item.value)).to.deep.equal(['x']);
      expect(component.$refs.select.selected.map(item => item.currentLabel)).to.deep.equal(['0', 'false']);
      component.value = [false];
      await Vue.nextTick();
      expect(component.$refs.select.selected.map(item => item.currentLabel)).to.deep.equal(['false']);
    });

    it('keeps a selected search result during a failed uncached search', async() => {
      const component = mount({
        cache: false,
        remoteMethod: query => query === 'ok'
          ? [{ value: 0, label: 'Zero' }]
          : Promise.reject(new Error('failed'))
      });
      await component.search('ok');
      component.value = 0;
      await Vue.nextTick();
      await component.search('fail');
      expect(component.remoteOptions).to.have.length(0);
      expect(component.$refs.select.selectedLabel).to.equal('Zero');
    });

    it('touches standalone options on read and enforces capacity after query release', () => {
      const items = [1, 2, 3].map(value => ({ value, label: String(value) }));
      cache.setOptions('lru', items, 'value', 3);
      expect(cache.getOption('lru', '1', 'value')).to.equal(undefined);
      expect(cache.getOption('lru', 1, 'value').value).to.equal(1);
      cache.setOption('lru', { value: 4, label: '4' }, 'value', 3);
      expect(cache.getOption('lru', 2, 'value')).to.equal(undefined);
      cache.set('refs', 'q', items, 20, 'value');
      cache.setOptions('refs', items, 'value', 1);
      expect(cache.stats('refs', 0).resolvedSize).to.equal(3);
      cache.invalidate('refs', 'q');
      expect(cache.stats('refs', 0).resolvedSize).to.equal(1);
    });

    it('refreshes overwritten queries and isolates cached nested values', () => {
      const item = { value: { id: 1 }, label: 'Original' };
      cache.set('q', 'a', [item], 2, 'id');
      cache.set('q', 'b', [], 2, 'id');
      cache.set('q', 'a', [item], 2, 'id');
      cache.set('q', 'c', [], 2, 'id');
      expect(cache.peek('q', 'b', 0)).to.equal(undefined);
      item.value.id = 2;
      cache.get('q', 'a', 0)[0].value.id = 3;
      expect(cache.getOption('q', 1, 'id').value.id).to.equal(1);
      expect(cache.get('q', 'a', 0)[0].value.id).to.equal(1);
    });

    it('keeps loading active until both independent requests finish', async() => {
      let resolveValue;
      let resolveQuery;
      const component = mount({
        value: 'old',
        cacheKey: 'overlap',
        remoteMethod: () => new Promise(resolve => { resolveQuery = resolve; }),
        resolveValue: () => new Promise(resolve => { resolveValue = resolve; })
      });
      const search = component.search('new');
      resolveQuery([{ value: 'new', label: 'New' }]);
      await search;
      expect(component.loading).to.equal(true);
      resolveValue([{ value: 'old', label: 'Old' }]);
      await Vue.nextTick();
      await Vue.nextTick();
      expect(component.loading).to.equal(false);
      expect(component.renderedOptions.map(item => item.label)).to.deep.equal(['New']);
      expect(component.$refs.select.selectedLabel).to.equal('Old');
    });

    it('does not truncate or deduplicate large result arrays on a cache hit', async() => {
      const items = Array.from({ length: 120 }, (_, i) => ({ value: i % 10, label: String(i) }));
      const component = mount({ cacheKey: 'long', remoteMethod: () => items });
      await component.search('q');
      expect(component.renderedOptions).to.have.length(120);
      await component.search('q');
      expect(component.renderedOptions.map(item => item.label)).to.deep.equal(items.map(item => item.label));
    });

    it('rebuilds query references when a new valueKey separates previously equal options', () => {
      const items = ['A', 'B'].map(code => ({ value: { id: 1, code }, label: code }));
      cache.set('split', 'q', items, 20, 'id');
      cache.reindex('split', 'code');
      expect(cache.getOption('split', 'A', 'code').label).to.equal('A');
      expect(cache.getOption('split', 'B', 'code').label).to.equal('B');
      cache.invalidate('split', 'q');
      expect(cache.getOption('split', 'A', 'code')).to.equal(undefined);
      expect(cache.getOption('split', 'B', 'code')).to.equal(undefined);
    });

    it('shows an empty menu and a working retry button with a selection', async() => {
      let fail = true;
      const component = mount({
        cacheKey: 'retry-menu',
        value: 1,
        filterable: true,
        options: [{ value: 1, label: 'Alice' }],
        remoteMethod(query) {
          if (query === 'none') return [];
          if (fail) throw new Error('network');
          return [{ value: 2, label: 'Bob' }];
        }
      });
      const select = component.$refs.select;
      const menu = select.$refs.popper.$el;
      select.visible = true;
      await Vue.nextTick();
      await component.search('none');
      await Vue.nextTick();
      expect(menu.querySelector('.el-select-dropdown__empty').textContent.trim()).to.equal('暂无数据');
      expect(select.options).to.have.length(0);
      await component.search('bob');
      await Vue.nextTick();
      const button = menu.querySelector('.el-remote-select__error button');
      expect(button).to.exist;
      expect(select.selected.currentLabel).to.equal('Alice');
      fail = false;
      button.click();
      await Vue.nextTick();
      expect(component.error).to.equal(false);
      expect(select.options.map(item => item.label)).to.deep.equal(['Bob']);
      select.visible = false;
      await Vue.nextTick();
      expect(select.selectedLabel).to.equal('Alice');
    });

    it('matches ids strictly across options, resolveValue and cached results', async() => {
      cache.setOption('typed', { value: 1, label: 'Numeric' }, 'value', 20);
      const calls = [];
      const component = mount({
        cacheKey: 'typed',
        value: '1',
        options: [{ value: 1, label: 'Numeric' }],
        remoteMethod: () => [{ value: 1, label: 'Numeric' }],
        resolveValue: values => {
          calls.push(values);
          return [{ value: '1', label: 'String' }];
        }
      });
      await component.search('one');
      await Vue.nextTick();
      expect(calls).to.deep.equal([['1']]);
      expect(component.$refs.select.selectedLabel).to.equal('String');
      expect(component.$refs.select.options[0].itemSelected).to.equal(false);
      component.invalidateOption('1');
      expect(cache.getOption('typed', 1, 'value').label).to.equal('Numeric');
    });

    it('refreshes remote labels without replacing the active keyword', async() => {
      const component = mount({
        cacheKey: 'rename',
        value: 1,
        filterable: true,
        options: [{ value: 1, label: 'Alice' }],
        remoteMethod: () => [{ value: 1, label: 'Ally' }]
      });
      const select = component.$refs.select;
      component.options = [{ value: 1, label: 'Alicia' }];
      await Vue.nextTick();
      expect(select.selectedLabel).to.equal('Alicia');
      select.visible = true;
      await Vue.nextTick();
      select.query = select.selectedLabel = 'al';
      await component.search('al');
      expect(select.selectedLabel).to.equal('al');
      expect(select.query).to.equal('al');
      select.visible = false;
      await Vue.nextTick();
      expect(select.selectedLabel).to.equal('Ally');
      cache.setOption('rename', { value: 1, label: 'Updated' }, 'value', 20);
      await Vue.nextTick();
      expect(select.selectedLabel).to.equal('Updated');
    });

    it('drops the old label on namespace change without changing the bound id', async() => {
      const events = [];
      const component = mount({
        cacheKey: 'old-label',
        value: 1,
        remoteMethod: () => [{ value: 1, label: 'Old' }]
      });
      component.$on(['change', 'input'], value => events.push(value));
      await component.search('old');
      await Vue.nextTick();
      expect(component.$refs.select.selectedLabel).to.equal('Old');
      component.cacheKey = 'new-label';
      await Vue.nextTick();
      expect(component.$refs.select.selectedLabel).to.equal('1');
      expect(component.$refs.select.cachedOptions).to.have.length(0);
      expect(component.lastQuery).to.equal('');
      expect(component.value).to.equal(1);
      expect(events).to.have.length(0);
    });

    it('keeps typed multiple tags while showing only matching results', async() => {
      const component = mount({
        cacheKey: 'mixed',
        multiple: true,
        value: [{ id: 1 }, { id: '1' }],
        valueKey: 'id',
        resolveValue: values => values.map(value => ({ value, label: typeof value.id })),
        remoteMethod: () => []
      });
      await component.search('none');
      await Vue.nextTick();
      const select = component.$refs.select;
      const labels = component.$el.querySelectorAll('.el-select__tags-text');
      expect(Array.from(labels).map(label => label.textContent)).to.deep.equal(['number', 'string']);
      expect(select.options).to.have.length(0);
      expect(select.emptyText).to.equal('暂无数据');
    });

    it('searches the same keyword again after changing scope while open', async() => {
      const calls = [];
      const component = mount({
        cacheKey: 'a',
        filterable: true,
        remoteMethod(query, context) {
          calls.push([query, context.cacheKey]);
          return [];
        }
      });
      const select = component.$refs.select;
      select.visible = true;
      await Vue.nextTick();
      select.handleQueryChange('user');
      component.cacheKey = 'b';
      await Vue.nextTick();
      select.handleQueryChange('user');
      expect(calls).to.deep.equal([['user', 'a'], ['user', 'b']]);
    });

    it('refreshes only selected ids affected by a cache write', () => {
      const component = mount({
        cacheKey: 'precise',
        multiple: true,
        value: [1, 2],
        options: [{ value: 1, label: 'One' }, { value: 2, label: 'Two' }],
        remoteMethod: () => []
      });
      const original = component.selectedOptions;
      const changes = [];
      component.$on('cache-change', change => changes.push(change.type));
      cache.set('precise', 'other', [{ value: 3, label: 'Three' }], 20, 'value');
      cache.setOption('precise', { value: 4, label: 'Four' }, 'value', 20);
      cache.updateOptions('precise', [{ value: 3, label: 'Changed' }], 'value');
      expect(changes).to.deep.equal(['set', 'option-set', 'options-update']);
      expect(component.selectedOptions).to.equal(original);
      cache.setOptions('precise', [{ value: 1, label: 'First' }, { value: 4, label: 'Fourth' }], 'value', 20);
      expect(component.selectedOptions[0].label).to.equal('First');
      expect(component.selectedOptions[1]).to.equal(original[1]);
      cache.set('precise', 'match', [{ value: 2, label: 'Second' }], 20, 'value');
      expect(component.selectedOptions[1].label).to.equal('Second');
      cache.updateOptions('precise', [{ value: 2, label: 'Updated' }], 'value');
      expect(component.selectedOptions[1].label).to.equal('Updated');
    });

    it('updates nested slot data without renormalizing the option list', async() => {
      vm = createVue({
        data: () => ({ options: [{ value: 1, label: 'One', disabled: false, meta: { note: 'before' } }] }),
        template: `<el-remote-select ref="select" :value="1" :options="options">
          <template slot="option" slot-scope="{ option }">
            <span class="note">{{ option.meta.note }}</span>
          </template>
        </el-remote-select>`
      }, true);
      const component = vm.$refs.select;
      const original = component.optionsNormalized;
      vm.options[0].meta.note = 'after';
      await Vue.nextTick();
      expect(component.optionsNormalized).to.equal(original);
      expect(component.$el.querySelector('.note').textContent).to.equal('after');
      vm.options[0].label = 'New';
      vm.options[0].disabled = true;
      await Vue.nextTick();
      expect(component.renderedOptions[0].label).to.equal('New');
      expect(component.$refs.select.options[0].disabled).to.equal(true);
      vm.options.push({ value: 2, label: 'Two', meta: { note: 'other' } });
      await Vue.nextTick();
      expect(component.renderedOptions).to.have.length(2);
    });

    it('tracks nested valueKey changes and sends only changed rows to the cache', async() => {
      const key = 'edit';
      const options = [1, 2].map(id => ({ value: { user: { id } }, label: String(id) }));
      cache.setOptions(key, options, 'user.id', 20);
      const component = mount({
        cacheKey: key,
        valueKey: 'user.id',
        value: { user: { id: 1 } },
        options,
        remoteMethod: () => []
      });
      cache.setOption(key, { value: { user: { id: 2 } }, label: 'External' }, 'user.id', 20);
      component.options[0].label = 'First';
      await Vue.nextTick();
      expect(cache.getOption(key, 2, 'user.id').label).to.equal('External');
      expect(component.$refs.select.selectedLabel).to.equal('First');
      component.options[0].value.user.id = 2;
      await Vue.nextTick();
      expect(component.selectedOptions[0].value.user.id).to.equal(1);
    });

    it('keeps partial matches and retries only missing ids after explicit retry', async() => {
      const calls = [];
      const errors = [];
      const successes = [];
      const component = mount({
        multiple: true,
        cacheKey: 'partial',
        value: [],
        remoteMethod: () => [],
        resolveValue(values) {
          calls.push(values.slice());
          return values.filter(value => value !== 2 || calls.length > 1)
            .map(value => ({ value, label: 'User ' + value }));
        }
      });
      component.$on('resolve-error', (error, values) => errors.push([error.code, values]));
      component.$on('resolve-success', values => successes.push(values));
      component.value = [1, 2, 3];
      await Vue.nextTick();
      expect(errors).to.deep.equal([['INCOMPLETE_RESOLUTION', [2]]]);
      expect(successes).to.have.length(0);
      expect(component.getCacheStats().resolvedSize).to.equal(2);
      expect(component.$refs.select.selected.map(item => item.currentLabel)).to.deep.equal(['User 1', '2', 'User 3']);
      await component.search('other');
      component.options = [{ value: 4, label: 'Four' }];
      cache.setOption('partial', { value: 5, label: 'Five' }, 'value', 20);
      await Vue.nextTick();
      expect(calls).to.deep.equal([[1, 2, 3]]);
      component.$el.querySelector('.el-remote-select__resolve-error button').click();
      await Vue.nextTick();
      expect(calls).to.deep.equal([[1, 2, 3], [2]]);
      expect(successes).to.deep.equal([[2]]);
      expect(component.resolveError).to.equal(false);
      expect(component.$refs.select.selected[1].currentLabel).to.equal('User 2');
    });

    it('clears missing ids from later options, cache writes or deselection', async() => {
      const calls = [];
      const component = mount({
        cacheKey: 'missing',
        value: [0, false, 3],
        multiple: true,
        remoteMethod: () => [],
        resolveValue: values => { calls.push(values); return Promise.resolve([]); }
      });
      await Vue.nextTick();
      await Vue.nextTick();
      expect(component.resolveError).to.equal(true);
      component.options = [{ value: 0, label: 'Zero' }];
      await Vue.nextTick();
      component.value = [0, false];
      await Vue.nextTick();
      expect(component.resolveError).to.equal(true);
      cache.setOption('missing', { value: false, label: 'False' }, 'value', 20);
      expect(component.resolveError).to.equal(false);
      expect(calls).to.deep.equal([[0, false, 3]]);
      expect(component.selectedOptions.map(item => item.label)).to.deep.equal(['Zero', 'False']);
    });

    it('does not retry a failed id when adding a new selection without caching', async() => {
      const calls = [];
      const component = mount({
        cache: false,
        value: ['a'],
        multiple: true,
        remoteMethod: () => [],
        resolveValue(values) {
          calls.push(values);
          if (calls.length === 1) throw new Error('offline');
          return values.map(value => ({ value, label: value }));
        }
      });
      component.value = ['a', 'b'];
      await Vue.nextTick();
      expect(calls).to.deep.equal([['a'], ['b']]);
      expect(component.resolveError).to.equal(true);
      component.retryResolve();
      expect(calls[2]).to.deep.equal(['a']);
      expect(component.resolveError).to.equal(false);
    });

    it('ignores late resolution after another component fills the missing value', async() => {
      let finish;
      const component = mount({
        cacheKey: 'pending-resolution',
        value: 1,
        remoteMethod: () => [],
        resolveValue: () => new Promise(resolve => { finish = resolve; })
      });
      const events = [];
      component.$on(['resolve-error', 'resolve-success'], () => events.push('late'));
      cache.setOption('pending-resolution', { value: 1, label: 'New' }, 'value', 20);
      expect(component.loading).to.equal(false);
      finish([{ value: 1, label: 'Old' }]);
      await Vue.nextTick();
      await Vue.nextTick();
      expect(component.$refs.select.selectedLabel).to.equal('New');
      expect(events).to.have.length(0);
    });

    it('resets failed keys when the valueKey or data scope changes', async() => {
      const calls = [];
      const component = mount({
        cacheKey: 'one',
        options: [{ value: { id: 9, code: 'other' }, label: 'Other' }],
        value: { id: 1, code: 'missing' },
        valueKey: 'id',
        remoteMethod: () => [],
        resolveValue(values, context) {
          calls.push([context.cacheKey, context.valueKey]);
          return [];
        }
      });
      component.valueKey = 'code';
      await Vue.nextTick();
      component.cacheKey = 'two';
      await Vue.nextTick();
      expect(calls).to.deep.equal([['one', 'id'], ['one', 'code'], ['two', 'code']]);
      component.value = null;
      await Vue.nextTick();
      expect(component.resolveError).to.equal(false);
    });

    it('cancels delayed input on teardown, scope and mode changes', async() => {
      const calls = [];
      const props = { cacheKey: 'delay', filterable: true, remoteMethod: q => { calls.push(q); return []; } };
      const first = mount(props);
      const single = first.$refs.select;
      single.visible = true;
      await Vue.nextTick();
      single.selectedLabel = 'destroyed';
      single.debouncedOnInputChange();
      destroyVM(first);
      first.search('late');

      const component = mount({ ...props, multiple: true, value: [] });
      const select = component.$refs.select;
      select.visible = true;
      await Vue.nextTick();
      select.debouncedQueryChange({ target: { value: 'old' } });
      component.cacheKey = 'next';
      await Vue.nextTick();
      await new Promise(resolve => setTimeout(resolve, 350));
      expect(calls).to.deep.equal([]);
      select.debouncedQueryChange({ target: { value: 'current' } });
      await new Promise(resolve => setTimeout(resolve, 350));
      expect(calls).to.deep.equal(['current']);
      select.debouncedQueryChange({ target: { value: 'disabled' } });
      component.remote = false;
      await Vue.nextTick();
      component.remote = true;
      await new Promise(resolve => setTimeout(resolve, 350));
      expect(calls).to.deep.equal(['current']);
      expect(component.lastQuery).to.equal('');
      expect(component.searched).to.equal(false);
    });

    it('resolves once with final values after a batched form update', async() => {
      const calls = [];
      vm = createVue({
        data: () => ({ form: { scope: 'a', id: 1, options: [] } }),
        template: `<el-remote-select cache :cache-key="form.scope" v-model="form.id"
          :options="form.options" :resolve-value="resolve" />`,
        methods: {
          resolve(values, context) {
            calls.push([context.cacheKey, values]);
            return Promise.resolve(values.map(value => ({ value, label: String(value) })));
          }
        }
      }, true);
      vm.form = { scope: 'b', id: 2, options: [] };
      await Vue.nextTick();
      vm.form = { scope: 'c', id: 3, options: [{ value: 3, label: 'Local' }] };
      await Vue.nextTick();
      expect(calls).to.deep.equal([['a', [1]], ['b', [2]]]);
    });

    it('tracks only the bound object id path for single and multiple values', async() => {
      const calls = [];
      vm = createVue({
        data: () => ({ user: { profile: { id: 1, note: '' } } }),
        template: `<div>
          <el-remote-select ref="single" remote :remote-method="search" :value="user"
            value-key="profile.id" :resolve-value="resolve" />
          <el-remote-select ref="many" multiple remote :remote-method="search" :value="[user]"
            value-key="profile.id" :resolve-value="resolve" />
        </div>`,
        methods: {
          search: () => [],
          resolve(values) {
            const id = values[0].profile.id;
            calls.push(id);
            return [{ value: values[0], label: 'User ' + id }];
          }
        }
      }, true);
      vm.user.profile.note = 'other';
      await Vue.nextTick();
      vm.user.profile.id = 2;
      await Vue.nextTick();
      expect(calls).to.deep.equal([1, 1, 2, 2]);
      expect(vm.$refs.single.$refs.select.selectedLabel).to.equal('User 2');
      expect(vm.$refs.many.$refs.select.selected[0].currentLabel).to.equal('User 2');
    });

    it('keeps historical query labels fresh without touching query order or duplicates', async() => {
      const component = mount({
        value: 1,
        cacheKey: 'rename-cached',
        remoteMethod: () => [
          { value: 1, label: 'Old', code: 'a' },
          { value: 1, label: 'Old', code: 'b' }
        ]
      });
      await component.search('a');
      await component.search('b');
      component.options = [{ value: 1, label: 'Latest' }];
      await Vue.nextTick();
      expect(component.getCacheList().map(entry => entry.query)).to.deep.equal(['a', 'b']);
      await component.search('a');
      expect(component.remoteOptions.map(item => item.label)).to.deep.equal(['Latest', 'Latest']);
      expect(component.remoteOptions.map(item => item.code)).to.deep.equal(['a', 'b']);
      expect(component.$refs.select.selectedLabel).to.equal('Latest');
      cache.setOption('rename-cached', { value: 1, label: 'Resolved' }, 'value', 20);
      await component.search('b');
      expect(component.$refs.select.selectedLabel).to.equal('Resolved');
    });

    it('blocks invalidated writes across components without blocking other queries', async() => {
      const finish = {};
      const props = {
        cache: true, remote: true, cacheKey: 'invalidation',
        remoteMethod: q => new Promise(resolve => { finish[q] = resolve; })
      };
      const first = mount(props);
      const second = createTest(RemoteSelect, props, true);
      try {
        const old = first.search('a');
        const other = second.search('b');
        second.invalidateCache('a');
        finish.a([{ value: 1, label: 'A' }]);
        finish.b([{ value: 2, label: 'B' }]);
        await Promise.all([old, other]);
        expect(first.getCacheList().map(entry => entry.query)).to.deep.equal(['b']);
        const pending = first.search('a');
        second.clearCache();
        finish.a([{ value: 1, label: 'Old' }]);
        await pending;
        expect(first.getCacheList()).to.deep.equal([]);
        const fresh = first.search('a');
        finish.a([{ value: 1, label: 'Fresh' }]);
        await fresh;
        expect(first.getCacheList()[0].options[0].label).to.equal('Fresh');
      } finally {
        destroyVM(second);
      }
    });

    it('skips individually invalidated options during pending resolution and search', async() => {
      let finishResolve;
      let finishSearch;
      const component = mount({
        cacheKey: 'pending-option', value: [1, 2], multiple: true,
        remoteMethod: () => new Promise(resolve => { finishSearch = resolve; }),
        resolveValue: () => new Promise(resolve => { finishResolve = resolve; })
      });
      const search = component.search('users');
      component.invalidateOption(1);
      const items = [{ value: 1, label: 'Old' }, { value: 2, label: 'Valid' }];
      finishResolve(items);
      finishSearch(items);
      await search;
      expect(cache.getOption('pending-option', 1, 'value')).to.equal(undefined);
      expect(cache.getOption('pending-option', 2, 'value').label).to.equal('Valid');
      expect(component.getCacheList()).to.have.length(0);
    });

    it('hides empty text before the minimum length and drops old results on mode changes', async() => {
      const component = mount({
        filterable: true, minQueryLength: 2, cacheKey: 'mode',
        remoteMethod: q => q === 'hit' ? [{ value: 1, label: 'One' }] : []
      });
      const select = component.$refs.select;
      select.query = 'a';
      await component.search('a');
      expect(select.emptyText).to.equal(false);
      await component.search('ab');
      expect(select.emptyText).to.equal('暂无数据');
      await component.search('hit');
      component.remote = false;
      await Vue.nextTick();
      component.remote = true;
      await Vue.nextTick();
      expect(component.renderedOptions).to.have.length(0);
      expect(component.getCacheStats().querySize).to.equal(2);
    });

    it('exposes cache controls', () => {
      const component = mount({ cacheKey: 'controls', remoteMethod: () => [] });
      expect(component.getCacheStats()).to.have.keys('size', 'querySize', 'resolvedSize');
      expect(component.getCacheList()).to.be.an('array');
    });

  });
});
