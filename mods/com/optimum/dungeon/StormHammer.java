/*
 * Optimum Dungeon: a tier 5 hammer that sometimes stuns with lightning.
 * Part of Optimum Dungeon, GPL-3.
 */
package com.optimum.dungeon;

import com.watabou.pixeldungeon.Assets;
import com.watabou.pixeldungeon.actors.Char;
import com.watabou.pixeldungeon.actors.buffs.Buff;
import com.watabou.pixeldungeon.actors.buffs.Paralysis;
import com.watabou.noosa.audio.Sample;
import com.watabou.utils.Random;
import com.watabou.pixeldungeon.effects.particles.SparkParticle;
import com.watabou.pixeldungeon.items.weapon.melee.MeleeWeapon;

public class StormHammer extends MeleeWeapon {
	
	{
		name = "storm hammer";
		image = 131;
	}
	
	public StormHammer() {
		super( 5, 0.9f, 1.2f );
	}
	
	@Override
	public void proc( Char attacker, Char defender, int damage ) {
		
		super.proc( attacker, defender, damage );
		
		if (Random.Int( 5 ) == 0 && defender.isAlive()) {
			defender.sprite.centerEmitter().burst( SparkParticle.FACTORY, 6 );
			Sample.INSTANCE.play( Assets.SND_LIGHTNING );
			Buff.prolong( defender, Paralysis.class, 2f );
		}
	}
	
	@Override
	public String desc() {
		return
			"Sparks crawl over the head of this hammer. Every so often it lands with a clap of thunder that leaves its target unable to move.";
	}
}
