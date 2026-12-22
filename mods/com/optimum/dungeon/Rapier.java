/*
 * Optimum Dungeon: a precise tier 2 blade.
 * Part of Optimum Dungeon, GPL-3.
 */
package com.optimum.dungeon;

import com.watabou.pixeldungeon.items.weapon.melee.MeleeWeapon;

public class Rapier extends MeleeWeapon {
	
	{
		name = "rapier";
		image = 128;
	}
	
	public Rapier() {
		super( 2, 1.4f, 0.9f );
	}
	
	@Override
	public String desc() {
		return
			"A slim blade made for finding gaps in armour. It rarely misses, though it does not hit very hard.";
	}
}
