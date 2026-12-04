# One template as a jigsaw structure

A generated site is usually one template. Wire it as a jigsaw structure whose
start pool holds that single piece. Four data files, plus the template:

```text
data/<ns>/
├── structure/<id>.nbt                         (Forge 1.20.1: structures/<id>.nbt)
├── worldgen/structure/<id>.json
├── worldgen/structure_set/<id>.json
├── worldgen/template_pool/<id>.json
└── tags/worldgen/biome/has_structure/<id>.json
```

## Structure

`start_height` sinks the template by however much was dug below the local
y `0`, and `project_start_to_heightmap` puts that y `0` on the terrain. The
height is sampled at the centre of the piece's bounding box.

```json
{
  "type": "minecraft:jigsaw",
  "biomes": "#example:has_structure/shrine",
  "step": "top_layer_modification",
  "terrain_adaptation": "none",
  "spawn_overrides": {},
  "start_pool": "example:shrine",
  "size": 1,
  "start_height": {
    "absolute": -3
  },
  "project_start_to_heightmap": "WORLD_SURFACE_WG",
  "max_distance_from_center": 80,
  "use_expansion_hack": false
}
```

- `terrain_adaptation: none` leaves the terrain alone, so the template must
  clear its own air and lay its own footing. `beard_thin` or `beard_box` would
  also hollow out any part of the template that sits below ground.
- `WORLD_SURFACE_WG` puts the site on land; `OCEAN_FLOOR_WG` on the sea floor.
  For an underground site drop `project_start_to_heightmap` and give an
  absolute `start_height`.
- Keep the template inside `max_distance_from_center` of its start.
- On 26.x and 1.21.x add `"liquid_settings": "ignore_waterlogging"` unless the
  site is meant to stand in water (see `waterlogging.md`). Validate the result
  with the world-generation skill's JSON checks for your exact version.

## Structure set

```json
{
  "structures": [
    {
      "structure": "example:shrine",
      "weight": 1
    }
  ],
  "placement": {
    "type": "minecraft:random_spread",
    "spacing": 28,
    "separation": 10,
    "salt": 41101
  }
}
```

Give each structure set its own salt so sites do not line up with each other.

## Template pool

```json
{
  "name": "example:shrine",
  "fallback": "minecraft:empty",
  "elements": [
    {
      "weight": 1,
      "element": {
        "element_type": "minecraft:single_pool_element",
        "location": "example:shrine",
        "processors": "minecraft:empty",
        "projection": "rigid"
      }
    }
  ]
}
```

On Forge 1.20.1 point `processors` at a processor list that keeps the site dry
(see `waterlogging.md`) instead of `minecraft:empty`.

## Biome tag

```json
{
  "replace": false,
  "values": [
    "minecraft:plains",
    "minecraft:meadow"
  ]
}
```

`/place structure` ignores the biome check, which is what makes it useful for
testing a site anywhere.
