/*
 * Optimum Dungeon: a very fast tier 3 pair of swords.
 * Part of Optimum Dungeon, GPL-3.
 */
package com.optimum.dungeon;

import com.watabou.pixeldungeon.items.weapon.melee.MeleeWeapon;

public class TwinBlades extends MeleeWeapon {
	
	{
		name = "twin blades";
		image = 129;
	}
	
	public TwinBlades() {
		super( 3, 1f, 0.5f );
	}
	
	@Override
	public String desc() {
		return
			"A matched pair of short, curved swords. Each cut is light, but two land in the time of one.";
	}
}
