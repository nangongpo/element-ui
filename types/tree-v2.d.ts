import { ElementUIComponent } from './component';

export type TreeKey = string | number;
export type TreeNodeData = Record<string, any>;
export type TreeData<T = TreeNodeData> = T[];

export interface TreeV2Props<T = TreeNodeData> {
  children?: string;
  label?: string;
  disabled?: string;
  value?: string;
  class?: string | ((data: T, node: TreeV2Node<T>) => string);
}
export interface TreeV2Node<T = any> { key: TreeKey; expanded: boolean; level: number; data: T; label: string; disabled: boolean; isLeaf: boolean; parent?: TreeV2Node<T>; children?: TreeV2Node<T>[]; }
export declare class ElTreeV2<T = any> extends ElementUIComponent {
  data: TreeData<T>;
  height: number;
  itemSize: number;
  indent: number;
  props: TreeV2Props<T>;
  filterMethod?: (query: string, data: T, node: TreeV2Node<T>) => boolean;
  defaultExpandedKeys: TreeKey[];
  defaultCheckedKeys: TreeKey[];
  currentNodeKey?: TreeKey;
  getCurrentNode(): T | undefined; getCurrentKey(): TreeKey | undefined; setCurrentKey(key: TreeKey): void;
  getCheckedKeys(leafOnly?: boolean): TreeKey[]; getCheckedNodes(leafOnly?: boolean): T[];
  getHalfCheckedKeys(): TreeKey[]; getHalfCheckedNodes(): T[]; setChecked(key: TreeKey, checked: boolean, deep?: boolean): void; setCheckedKeys(keys: TreeKey[]): void;
  filter(value: string): void; setData(data: T[]): void; getNode(data: T | TreeKey): TreeV2Node<T> | undefined;
  expandNode(node: TreeV2Node<T> | TreeKey): void; collapseNode(node: TreeV2Node<T> | TreeKey): void; setExpandedKeys(keys: TreeKey[]): void;
  scrollToNode(key: TreeKey, strategy?: 'auto' | 'smart' | 'center' | 'start' | 'end'): void; scrollTo(offset: number): void;
}
