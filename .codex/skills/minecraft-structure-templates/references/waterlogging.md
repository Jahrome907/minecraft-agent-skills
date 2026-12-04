# Why generated sites flood, and how to stop it

## What happens

When a template is placed, every waterloggable block it sets (slabs, stairs,
walls, fences, panes, chains, lanterns, ladders, pointed dripstone, candles,
glow lichen) is checked against the world's fluid at that cell. If the world
had water there, the block comes out waterlogged, whatever the template said,
and a waterlogged block is a water source.

Underground, that water is usually an aquifer. A crypt dug at y 30 to 45 near
sea level cuts straight through them, so its stair slabs and hanging chains
turn into springs and the rooms fill.

There is a second path. The game places a structure one chunk at a time. A
waterloggable block on a chunk seam is also waterlogged from a water source in
the neighbouring cell, and if that cell belongs to a chunk the structure has
not reached yet, it still holds the world's water. That one block then floods
the finished rooms even though every wall around it is solid.

Symptoms: water on the floor of a sealed room, a waterfall from a ceiling with
no hole in it, a structure that is dry in one world and flooded in another.

## 26.x and 1.21.x

The jigsaw structure has `liquid_settings` (added in 1.21-pre1). Set it to keep
the template's own `waterlogged` values:

```json
{
  "liquid_settings": "ignore_waterlogging"
}
```

The default is `apply_waterlogging`. A single pool element can override the
structure's value with `override_liquid_settings`. Keep `apply_waterlogging`
for a site that is meant to stand in water, such as a sunken ruin.

## Forge 1.20.1

There is no data switch. A structure processor's `finalizeProcessing` runs
before the template's blocks are placed and gets the level, so it can drain the
water where the template wants a dry waterloggable block. It also drains the
neighbouring cells across the chunk seam, but only where the template sets a
non-fluid block itself, so water the design asks for is left alone.

```java
package com.example.worldgen;

import com.mojang.serialization.Codec;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.registries.Registries;
import net.minecraft.world.level.LevelReader;
import net.minecraft.world.level.ServerLevelAccessor;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.properties.BlockStateProperties;
import net.minecraft.world.level.levelgen.structure.BoundingBox;
import net.minecraft.world.level.levelgen.structure.templatesystem.StructurePlaceSettings;
import net.minecraft.world.level.levelgen.structure.templatesystem.StructureProcessor;
import net.minecraft.world.level.levelgen.structure.templatesystem.StructureProcessorType;
import net.minecraft.world.level.levelgen.structure.templatesystem.StructureTemplate;
import net.minecraftforge.registries.DeferredRegister;
import net.minecraftforge.registries.RegistryObject;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class DryProcessor extends StructureProcessor {
    public static final Codec<DryProcessor> CODEC = Codec.unit(DryProcessor::new);
    public static final DeferredRegister<StructureProcessorType<?>> TYPES =
            DeferredRegister.create(Registries.STRUCTURE_PROCESSOR, "example");
    public static final RegistryObject<StructureProcessorType<DryProcessor>> TYPE =
            TYPES.register("dry", () -> () -> CODEC);

    @Override
    public StructureTemplate.StructureBlockInfo processBlock(LevelReader level, BlockPos offset, BlockPos pos,
            StructureTemplate.StructureBlockInfo original, StructureTemplate.StructureBlockInfo info,
            StructurePlaceSettings settings) {
        return info;
    }

    @Override
    public List<StructureTemplate.StructureBlockInfo> finalizeProcessing(ServerLevelAccessor level, BlockPos offset,
            BlockPos pos, List<StructureTemplate.StructureBlockInfo> original,
            List<StructureTemplate.StructureBlockInfo> processed, StructurePlaceSettings settings) {
        BoundingBox box = settings.getBoundingBox();
        Map<BlockPos, BlockState> want = new HashMap<>();
        for (StructureTemplate.StructureBlockInfo info : processed) want.put(info.pos(), info.state());
        for (StructureTemplate.StructureBlockInfo info : processed) {
            BlockState st = info.state();
            if (!st.hasProperty(BlockStateProperties.WATERLOGGED) || st.getValue(BlockStateProperties.WATERLOGGED)) continue;
            if (box != null && !box.isInside(info.pos())) continue;
            drain(level, info.pos());
            for (Direction d : Direction.values()) {
                BlockPos n = info.pos().relative(d);
                if (box != null && box.isInside(n)) continue;
                BlockState w = want.get(n);
                if (w != null && w.getFluidState().isEmpty()) drain(level, n);
            }
        }
        return processed;
    }

    private static void drain(ServerLevelAccessor level, BlockPos p) {
        if (!level.getFluidState(p).isEmpty()) level.setBlock(p, Blocks.AIR.defaultBlockState(), 2);
    }

    @Override
    protected StructureProcessorType<?> getType() {
        return TYPE.get();
    }
}
```

Register `TYPES` on the mod event bus, then add a processor list at
`data/example/worldgen/processor_list/dry.json`:

```json
{
  "processors": [
    {
      "processor_type": "example:dry"
    }
  ]
}
```

and set the pool element's `"processors": "example:dry"`. Leave it off sites
meant to stand in water.

## Without code

- Avoid waterloggable blocks in rooms below the water table: full blocks for
  stair steps, end rods instead of chains and lanterns.
- Put a rim of walls or bottom slabs round shafts that open to the surface.
  Flowing water does not enter a waterloggable block, so it stops at the rim.

## Checking

The flood shows only in a world, and only where there is water. Place the site
somewhere wet (next to an ocean, or deep enough to hit an aquifer), then count
fluid cells inside its rooms. `verification.md` shows a scan of a saved world
that tells water inside the walls from the aquifer outside them.
