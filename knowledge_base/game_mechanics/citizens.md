---
title: Guinea pig residents and personalities
category: game_mechanics
feature: citizens
status: implemented
updated: 2026-12-01
---

# Guinea pig residents and personalities

## What every guinea pig has
Each resident has a name, a coat, a personality trait, a favorite snack, a best friend, a birthday, and needs: food, water, joy and health. Founders of a new town are Toki, Mochi, Poke, Miso Soup and Masaki.

## Personality traits in the game
- Foodie: lives for snacks. Treats make this pig extra happy, but it gets hungry faster.
- Social Butterfly: loves company and gets a big mood boost hanging out with its best friend.
- Sleepy: naps a lot, especially at night and on benches. Stays calm, so joy drops slower.
- Zoomies: runs fast and popcorns when happy. Play Parks count double for this pig.
- Brainy: a natural analyst. Earns 50% more at Masaki Capital, Bron Corp and Adam & Associates.
- Fancy: loves being pampered. Earns more as a stylist and loves decorations.
- Shy: prefers quiet. Messy poop bothers this pig less, but parties are a lot.

## Named characters
Masaki is the investment banker pig who runs Masaki Capital. Bronson moves to town as CEO once Bron Corp opens in Job City. Adam is a lawyer pig and Bronson's friend, who runs Adam & Associates. Emma is an artist with a beret and glasses who is tied to the art studio and gallery.

## In the database
The `citizens` table stores one row per guinea pig: name, fur color, personality, favorite snack, happiness, health, the household it lives in and the day it arrived. Friendships and family links are rows in `citizen_relationships`.
