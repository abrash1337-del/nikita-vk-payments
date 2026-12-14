'use strict';
// What VK sees when it asks "how much does item X cost" (get_item).
// Keyed by VK app id, then by item id. The item id MUST match the one the game
// passes to VKWebAppShowOrderBox ({ type: 'item', item: '<id>' }).
// price = whole VK votes (integer >= 1). title <= 48 chars.
const CATALOG = {
  // ДОТОЧИ
  '54941178': {
    bonus_try: { title: 'Бонусная попытка', price: 3 }
  }
};
module.exports = { CATALOG };
