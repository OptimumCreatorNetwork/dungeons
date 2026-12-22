/*
 * Optimum Dungeon: a sewer monster whose tongue reaches two tiles.
 * Part of Optimum Dungeon, GPL-3.
 */
package com.optimum.dungeon;

import com.watabou.pixeldungeon.actors.Char;
import com.watabou.pixeldungeon.actors.mobs.Mob;
import com.watabou.utils.Random;
import com.watabou.pixeldungeon.items.Generator;
import com.watabou.pixeldungeon.levels.Level;
import com.watabou.pixeldungeon.mechanics.Ballistica;

public class BogToad extends Mob {
	
	{
		name = "bog toad";
		spriteClass = ToadSprite.class;
		
		HP = HT = 11;
		defenseSkill = 5;
		
		EXP = 3;
		maxLvl = 9;
		
		loot = Generator.Category.SEED;
		lootChance = 0.12f;
	}
	
	@Override
	public int damageRoll() {
		return Random.NormalIntRange( 1, 4 );
	}
	
	@Override
	public int attackSkill( Char target ) {
		return 10;
	}
	
	@Override
	public int dr() {
		return 1;
	}
	
	// the tongue reaches over a tile, but not past walls or other monsters
	@Override
	protected boolean canAttack( Char enemy ) {
		return Level.distance( pos, enemy.pos ) <= 2 && Ballistica.cast( pos, enemy.pos, false, true ) == enemy.pos;
	}
	
	@Override
	public String description() {
		return
			"A toad the size of a dog, grown fat on whatever drifts through the sewers. Its sticky tongue reaches further than you would like.";
	}
}
