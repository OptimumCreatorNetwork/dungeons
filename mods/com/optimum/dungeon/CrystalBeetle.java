/*
 * Optimum Dungeon: a cave monster with a shell that hurts whoever hits it.
 * Part of Optimum Dungeon, GPL-3.
 */
package com.optimum.dungeon;

import com.watabou.pixeldungeon.Dungeon;
import com.watabou.pixeldungeon.ResultDescriptions;
import com.watabou.pixeldungeon.actors.Char;
import com.watabou.pixeldungeon.utils.GLog;
import com.watabou.pixeldungeon.utils.Utils;
import com.watabou.pixeldungeon.actors.mobs.Mob;
import com.watabou.utils.Random;
import com.watabou.pixeldungeon.effects.Splash;
import com.watabou.pixeldungeon.items.Generator;
import com.watabou.pixeldungeon.levels.Level;

public class CrystalBeetle extends Mob {
	
	{
		name = "crystal beetle";
		spriteClass = BeetleSprite.class;
		
		HP = HT = 38;
		defenseSkill = 8;
		
		EXP = 11;
		maxLvl = 20;
		
		loot = Generator.Category.GOLD;
		lootChance = 0.5f;
	}
	
	@Override
	public int damageRoll() {
		return Random.NormalIntRange( 5, 13 );
	}
	
	@Override
	public int attackSkill( Char target ) {
		return 19;
	}
	
	@Override
	public int dr() {
		return 11;
	}
	
	@Override
	public int defenseProc( Char enemy, int damage ) {
		// splinters fly back at anyone hitting it from right beside it
		if (damage > 0 && Level.adjacent( pos, enemy.pos )) {
			int back = Random.IntRange( 1, 1 + damage / 4 );
			Splash.at( sprite.center(), 0xFF5fd0ff, 4 );
			enemy.damage( back, this );
			if (enemy == Dungeon.hero && !enemy.isAlive()) {
				Dungeon.fail( Utils.format( ResultDescriptions.MOB, Utils.indefinite( name ), Dungeon.depth ) );
				GLog.n( "The crystal beetle's splinters killed you..." );
			}
		}
		return super.defenseProc( enemy, damage );
	}
	
	@Override
	public String description() {
		return
			"Crystals have grown through this beetle's shell until there is more gem than insect. Hitting it by hand hurts almost as much as being hit by it: better to fight it from a distance.";
	}
}
