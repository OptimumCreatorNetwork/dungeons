/*
 * Optimum Dungeon: a prison monster that chains you to the spot.
 * Part of Optimum Dungeon, GPL-3.
 */
package com.optimum.dungeon;

import com.watabou.pixeldungeon.actors.Char;
import com.watabou.pixeldungeon.actors.buffs.Buff;
import com.watabou.pixeldungeon.actors.buffs.Roots;
import com.watabou.pixeldungeon.actors.mobs.Mob;
import com.watabou.utils.Random;
import com.watabou.pixeldungeon.items.Generator;
import com.watabou.pixeldungeon.sprites.CharSprite;

public class Jailer extends Mob {
	
	{
		name = "jailer";
		spriteClass = JailerSprite.class;
		
		HP = HT = 26;
		defenseSkill = 10;
		
		EXP = 7;
		maxLvl = 15;
		
		loot = Generator.Category.ARMOR;
		lootChance = 0.1f;
	}
	
	@Override
	public int damageRoll() {
		return Random.NormalIntRange( 3, 8 );
	}
	
	@Override
	public int attackSkill( Char target ) {
		return 13;
	}
	
	@Override
	public int dr() {
		return 5;
	}
	
	@Override
	public int attackProc( Char enemy, int damage ) {
		if (Random.Int( 4 ) == 0 && enemy.buff( Roots.class ) == null) {
			Buff.prolong( enemy, Roots.class, 3f );
			enemy.sprite.showStatus( CharSprite.NEGATIVE, "chained" );
		}
		return damage;
	}
	
	@Override
	public String description() {
		return
			"The prison was abandoned long ago, but nobody told the jailers. They still carry their lanterns, their keys, and chains to keep you exactly where you are.";
	}
}
