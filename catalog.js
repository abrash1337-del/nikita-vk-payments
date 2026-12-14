'use strict';
// What VK sees when it asks "how much does item X cost" (get_item).
// Keyed by VK app id, then by item id. The item id MUST match the one the game
// passes to VKWebAppShowOrderBox ({ type: 'item', item: '<id>' }).
// price = whole VK votes (integer >= 1). title <= 48 chars.
const CATALOG = {
  // ДОТОЧИ
  '54941178': {
    bonus_try: { title: 'Бонусная попытка', price: 3 }
  },
  // Нейрослоп
  '54941998': {
    revive: { title: 'Продолжить дело (+1 печать)', price: 3 }
  },
  // Я ТЕБЯ МОГНУ
  '54941684': {
    mega_boost: { title: 'Мега-буст на 10 минут', price: 3 }
  },
  // От моста до миллиона
  '54780180': {
    mega_boost: { title: 'Мега-бонус: доход x2 и здоровье', price: 3 }
  }
};
module.exports = { CATALOG };
