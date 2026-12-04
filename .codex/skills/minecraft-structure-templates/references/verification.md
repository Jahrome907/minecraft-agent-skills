# Checking a generated site

Static checks prove the file; only a world proves the site. Do both.

## Before placing: the template's contract

Puzzle sites keep a contract with their mod code: a controller block entity
reads inputs within a radius, a reward block needs its NBT. Check it on the
file:

```bash
node ./scripts/inspect-template.mjs build/shrine.nbt \
  --be example:controller --radius example:input=12
```

The script exits non-zero when an input lies outside the radius. Add a check
like this to the generator itself so a redesign cannot quietly move an input
out of reach.

## Placing it

In a dev world with cheats, the vanilla command places a jigsaw structure at a
position without the biome check:

```mcfunction
forceload add 5900 5900 6100 6100
place structure example:shrine 6000 64 6000
```

Force-load the area first and give it time to load; the client may need a few
seconds to draw the changed chunks before a screenshot shows them. Test in two
places at least: one dry, one wet (beside an ocean or a river). A site that
only floods near water passes every dry test.

## Rotation

A jigsaw start picks a random rotation, so a template's north is not the
world's north. Recover the turn from two blocks whose template positions you
know (say a controller and a reward), then rotate any camera or offset by it:

```java
// template vector a->b and world vector a->b, in the x-z plane
double raw = Math.atan2(wb.getZ() - wa.getZ(), wb.getX() - wa.getX()) - Math.atan2(tz, tx);
double turn = Math.round(raw / (Math.PI / 2)) * (Math.PI / 2);
double c = Math.cos(turn), s = Math.sin(turn);
double worldDx = dx * c - dz * s, worldDz = dx * s + dz * c;
float worldYaw = yaw + (float) Math.toDegrees(turn);
```

A site that is symmetric about a vertical axis needs no turn.

## Reading the result

Look at the site from outside and inside, at night as well as by day if it
has lights. For anything a picture cannot settle (is that blue floor water or a
texture?), read the world itself. A saved world's region files are plain
Anvil: a short script can print a slice of block states, with
`waterlogged=true` marked, so water inside the walls can be told from an
aquifer outside them. Then count the fluid cells inside each room; any room
that is not meant to hold water should have none.
