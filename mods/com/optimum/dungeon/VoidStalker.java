/*
 * Optimum Dungeon: a monster of the demon halls that steps through the dark to reach you.
 * Part of Optimum Dungeon, GPL-3.
 */
package com.optimum.dungeon;

import com.watabou.pixeldungeon.Dungeon;
import com.watabou.pixeldungeon.actors.Actor;
import com.watabou.pixeldungeon.actors.Char;
import com.watabou.pixeldungeon.actors.buffs.Blindness;
import com.watabou.pixeldungeon.actors.buffs.Buff;
import com.watabou.pixeldungeon.actors.mobs.Mob;
import com.watabou.utils.Bundle;
import com.watabou.utils.Random;
import com.watabou.pixeldungeon.effects.CellEmitter;
import com.watabou.pixeldungeon.effects.Speck;
import com.watabou.pixeldungeon.items.Generator;
import com.watabou.pixeldungeon.items.wands.WandOfBlink;
import com.watabou.pixeldungeon.levels.Level;

public class VoidStalker extends Mob {
	
	{
		name = "void stalker";
		spriteClass = StalkerSprite.class;
		
		HP = HT = 75;
		defenseSkill = 22;
		
		EXP = 15;
		maxLvl = 27;
		
		loot = Generator.Category.POTION;
		lootChance = 0.4f;
	}
	
	@Override
	public int damageRoll() {
		return Random.NormalIntRange( 14, 24 );
	}
	
	@Override
	public int attackSkill( Char target ) {
		return 32;
	}
	
	@Override
	public int dr() {
		return 10;
	}
	
	private int wait = 0;
	
	private static final String WAIT = "wait";
	
	@Override
	public void storeInBundle( Bundle bundle ) {
		super.storeInBundle( bundle );
		bundle.put( WAIT, wait );
	}
	
	@Override
	public void restoreFromBundle( Bundle bundle ) {
		super.restoreFromBundle( bundle );
		wait = bundle.getInt( WAIT );
	}
	
	// from a distance it steps through the dark and appears beside you, then has to rest before doing it again
	@Override
	protected boolean getCloser( int target ) {
		
		if (wait > 0) {
			wait--;
		} else if (state == HUNTING && enemy != null && Level.fieldOfView[pos] && Level.distance( pos, enemy.pos ) > 2) {
			
			int best = -1;
			for (int n : Level.NEIGHBOURS8) {
				int cell = enemy.pos + n;
				if (cell >= 0 && cell < Level.LENGTH && Level.passable[cell] && Actor.findChar( cell ) == null &&
					(best == -1 || Random.Int( 3 ) == 0)) {
					best = cell;
				}
			}
			
			if (best != -1) {
				wait = 8;
				CellEmitter.get( pos ).start( Speck.factory( Speck.WOOL ), 0.05f, 6 );
				WandOfBlink.appear( this, best );
				Dungeon.level.mobPress( this );
				return true;
			}
		}
		
		return super.getCloser( target );
	}
	
	@Override
	public int attackProc( Char enemy, int damage ) {
		if (Random.Int( 5 ) == 0) {
			Buff.prolong( enemy, Blindness.class, 3f );
			Dungeon.observe();
		}
		return damage;
	}
	
	@Override
	public String description() {
		return
			"Something wearing the shape of a cloak. It does not walk towards you so much as stop being there and start being here.";
	}
}
