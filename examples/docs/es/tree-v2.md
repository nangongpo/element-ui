## Árbol virtualizado Tree V2

Tree V2 utiliza una lista virtual de altura fija para renderizar grandes cantidades de nodos. Incluye expansión, selección, filtrado, contenido personalizado y desplazamiento programático.

:::tip

Al usar la virtualización, define una propiedad `height` numérica. La altura predeterminada de cada nodo es `26` y se puede cambiar con `item-size`.

:::

### Uso básico

El ejemplo renderiza 40 nodos raíz y muestra que solo se crean los nodos visibles.

:::demo tree-v2/basic
:::

### Árbol seleccionable

Usa `show-checkbox` para mostrar casillas. Los nodos padre e hijo se sincronizan por defecto; utiliza `check-strictly` para mantenerlos independientes.

:::demo tree-v2/checkbox
:::

### Nodos deshabilitados

Mapea el campo deshabilitado con `props.disabled`.

:::demo tree-v2/disabled
:::

### Expansión y selección inicial

Usa `default-expanded-keys` y `default-checked-keys` para definir el estado inicial.

:::demo tree-v2/default-state
:::

### Contenido personalizado

El slot predeterminado recibe `{ node, data }`. `data` es el dato original y `node` contiene información como `key`, `level` e `isLeaf`.

:::demo tree-v2/custom-node
:::

### Clase personalizada

`props.class` acepta una cadena o una función que devuelve una clase para cada nodo.

Usa la flecha para expandir y la casilla para seleccionar.

:::demo tree-v2/custom-class
:::

### Icono personalizado

El slot predeterminado expone `node.isLeaf` y `node.expanded` para cambiar el icono según el estado.

:::demo tree-v2/custom-icon
:::

### Filtrado y desplazamiento

Proporciona `filter-method` y llama a `filter(value)` mediante la referencia del componente. Las ramas coincidentes se expanden automáticamente y `scrollToNode(key, strategy)` permite localizar un nodo.

:::demo tree-v2/filter
:::

### Métodos de instancia

Tree V2 expone `getNode`, `setData`, `setExpandedKeys`, `setCheckedKeys`, `getCheckedNodes`, `filter`, `scrollToNode` y `scrollTo`.
