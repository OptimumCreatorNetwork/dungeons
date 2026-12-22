/*
 * Optimum Dungeon: a net that holds a monster in place.
 * Part of Optimum Dungeon, GPL-3.
 */
package com.optimum.dungeon;

import com.watabou.pixeldungeon.actors.Actor;
import com.watabou.pixeldungeon.actors.Char;
import com.watabou.pixeldungeon.actors.buffs.Buff;
import com.watabou.pixeldungeon.actors.buffs.Roots;
import com.watabou.utils.Random;
import com.watabou.pixeldungeon.items.Item;
import com.watabou.pixeldungeon.levels.Level;

public class ThrowingNet extends Item {
	
	{
		name = "throwing net";
		image = 133;
		defaultAction = AC_THROW;
		stackable = true;
	}
	
	@Override
	protected void onThrow( int cell ) {
		Char ch = Level.pit[cell] ? null : Actor.findChar( cell );
		if (ch == null || ch == curUser) {
			super.onThrow( cell );
		} else {
			Buff.prolong( ch, Roots.class, 6f );
			ch.sprite.showStatus( com.watabou.pixeldungeon.sprites.CharSprite.NEGATIVE, "netted" );
		}
	}
	
	@Override
	public boolean isUpgradable() {
		return false;
	}
	
	@Override
	public boolean isIdentified() {
		return true;
	}
	
	@Override
	public Item random() {
		quantity = Random.IntRange( 1, 2 );
		return this;
	}
	
	@Override
	public int price() {
		return 12 * quantity;
	}
	
	@Override
	public String info() {
		return
			"A weighted net. Whoever it lands on is stuck in place for a while, which is plenty of time to run, or to fetch your bow.";
	}
}
