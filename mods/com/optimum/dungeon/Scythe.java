/*
 * Optimum Dungeon: a tier 4 weapon that sweeps through everything beside you.
 * Part of Optimum Dungeon, GPL-3.
 */
package com.optimum.dungeon;

import com.watabou.pixeldungeon.Dungeon;
import com.watabou.pixeldungeon.actors.Char;
import com.watabou.pixeldungeon.actors.mobs.Mob;
import com.watabou.pixeldungeon.actors.mobs.npcs.NPC;
import com.watabou.pixeldungeon.items.weapon.melee.MeleeWeapon;
import java.util.ArrayList;
import com.watabou.pixeldungeon.levels.Level;

public class Scythe extends MeleeWeapon {
	
	{
		name = "scythe";
		image = 130;
	}
	
	public Scythe() {
		super( 4, 0.9f, 1.2f );
	}
	
	@Override
	public void proc( Char attacker, Char defender, int damage ) {
		
		super.proc( attacker, defender, damage );
		
		// the swing carries on through the other monsters beside you, for half the damage
		ArrayList<Mob> near = new ArrayList<Mob>();
		for (Mob mob : Dungeon.level.mobs) {
			if (mob != defender && !(mob instanceof NPC) && mob.isAlive() && Level.adjacent( attacker.pos, mob.pos )) {
				near.add( mob );
			}
		}
		for (Mob mob : near) {
			int dmg = damage / 2 - mob.dr() / 2;
			if (dmg > 0) {
				mob.sprite.bloodBurstA( attacker.sprite.center(), dmg );
				mob.sprite.flash();
				mob.damage( dmg, this );
			}
		}
	}
	
	@Override
	public String desc() {
		return
			"A long, heavy blade that swings wide. Whatever stands beside you when you swing it is caught as well.";
	}
}
