/*
 * Optimum Dungeon: a rare visitor to any floor: it runs, and drops gold if you catch it.
 * Part of Optimum Dungeon, GPL-3.
 */
package com.optimum.dungeon;

import com.watabou.pixeldungeon.Dungeon;
import com.watabou.pixeldungeon.actors.Char;
import com.watabou.pixeldungeon.actors.mobs.Mob;
import com.watabou.utils.Random;
import com.watabou.pixeldungeon.items.Generator;
import com.watabou.pixeldungeon.items.Gold;
import com.watabou.pixeldungeon.levels.Level;
import com.watabou.pixeldungeon.utils.GLog;

public class TreasureGoblin extends Mob {
	
	{
		name = "treasure goblin";
		spriteClass = GoblinSprite.class;
		
		HP = HT = 14;
		defenseSkill = 6;
		
		EXP = 5;
		maxLvl = 30;
		
		HT = HP = 10 + Dungeon.depth * 3;
		baseSpeed = 1.15f;
	}
	
	@Override
	public int damageRoll() {
		return Random.NormalIntRange( 1, 3 );
	}
	
	@Override
	public int attackSkill( Char target ) {
		return 8;
	}
	
	@Override
	public int dr() {
		return 0;
	}
	
	@Override
	protected boolean act() {
		// it never fights: as soon as it knows about you, it runs
		if (state == HUNTING) {
			state = FLEEING;
		}
		return super.act();
	}
	
	@Override
	public void notice() {
		super.notice();
		if (Dungeon.visible[pos]) {
			GLog.h( "A treasure goblin! Catch it!" );
		}
	}
	
	@Override
	public int defenseProc( Char enemy, int damage ) {
		// coins spill out of the sack with every hit
		if (damage > 0) {
			Dungeon.level.drop( new Gold( Random.IntRange( 5, 10 + Dungeon.depth * 5 ) ), pos ).sprite.drop();
		}
		return super.defenseProc( enemy, damage );
	}
	
	@Override
	public void die( Object cause ) {
		
		super.die( cause );
		
		int piles = 0;
		for (int n : Level.NEIGHBOURS9) {
			int cell = pos + n;
			if (piles < 4 && cell >= 0 && cell < Level.LENGTH && Level.passable[cell]) {
				piles++;
				Dungeon.level.drop( new Gold( Random.IntRange( 15 + Dungeon.depth * 6, 30 + Dungeon.depth * 14 ) ), cell ).sprite.drop( pos );
			}
		}
		Dungeon.level.drop( Generator.random(), pos ).sprite.drop();
	}
	
	@Override
	public String description() {
		return
			"It has a sack of gold bigger than itself and absolutely no intention of sharing. Catch it before it gets away!";
	}
}
