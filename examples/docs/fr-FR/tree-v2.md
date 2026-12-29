## Arbre virtualisé Tree V2

Tree V2 utilise une liste virtuelle de hauteur fixe pour afficher de grandes quantités de nœuds. Il prend en charge le dépliage, la sélection, le filtrage, le contenu personnalisé et le défilement programmatique.

:::tip

Avec la virtualisation, définissez une propriété `height` numérique. La hauteur par défaut d’un nœud est `26` et peut être modifiée avec `item-size`.

:::

### Utilisation de base

Cet exemple affiche 40 nœuds racine et montre que seuls les nœuds visibles sont rendus.

:::demo tree-v2/basic
:::

### Arbre sélectionnable

Utilisez `show-checkbox` pour activer les cases à cocher. Les nœuds parents et enfants sont liés par défaut ; utilisez `check-strictly` pour les rendre indépendants.

:::demo tree-v2/checkbox
:::

### Nœuds désactivés

Mappez le champ désactivé avec `props.disabled`.

:::demo tree-v2/disabled
:::

### État initial développé et sélectionné

Utilisez `default-expanded-keys` et `default-checked-keys` pour définir l’état initial.

:::demo tree-v2/default-state
:::

### Contenu personnalisé

Le slot par défaut reçoit `{ node, data }`. `data` correspond aux données originales et `node` contient notamment `key`, `level` et `isLeaf`.

:::demo tree-v2/custom-node
:::

### Classe personnalisée

`props.class` accepte une chaîne ou une fonction qui retourne une classe pour chaque nœud.

Cliquez sur la flèche pour déplier et sur la case pour sélectionner.

:::demo tree-v2/custom-class
:::

### Icône personnalisée

Le slot par défaut expose `node.isLeaf` et `node.expanded` pour adapter l’icône à l’état du nœud.

:::demo tree-v2/custom-icon
:::

### Filtrage et défilement

Fournissez `filter-method`, puis appelez `filter(value)` via la référence du composant. Les branches correspondantes sont dépliées automatiquement et `scrollToNode(key, strategy)` permet d’atteindre un nœud.

:::demo tree-v2/filter
:::

### Méthodes d’instance

Tree V2 expose `getNode`, `setData`, `setExpandedKeys`, `setCheckedKeys`, `getCheckedNodes`, `filter`, `scrollToNode` et `scrollTo`.
