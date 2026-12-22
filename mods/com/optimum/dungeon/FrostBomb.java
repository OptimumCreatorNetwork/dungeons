/*
 * Optimum Dungeon: a bomb that freezes what it hits.
 * Part of Optimum Dungeon, GPL-3.
 */
package com.optimum.dungeon;

import com.watabou.pixeldungeon.Assets;
import com.watabou.pixeldungeon.Dungeon;
import com.watabou.pixeldungeon.actors.blobs.Blob;
import com.watabou.pixeldungeon.actors.blobs.Fire;
import com.watabou.pixeldungeon.actors.blobs.Freezing;
import com.watabou.noosa.audio.Sample;
import com.watabou.utils.Random;
import com.watabou.pixeldungeon.effects.Splash;
import com.watabou.pixeldungeon.items.Item;
import com.watabou.pixeldungeon.levels.Level;

public class FrostBomb extends Item {
	
	{
		name = "frost bomb";
		image = 132;
		defaultAction = AC_THROW;
		stackable = true;
	}
	
	@Override
	protected void onThrow( int cell ) {
		if (Level.pit[cell]) {
			super.onThrow( cell );
			return;
		}
		Sample.INSTANCE.play( Assets.SND_SHATTER );
		if (Dungeon.visible[cell]) {
			Splash.at( cell, 0xFF9fe6ff, 12 );
		}
		Fire fire = (Fire)Dungeon.level.blobs.get( Fire.class );
		for (int n : Level.NEIGHBOURS9) {
			int c = cell + n;
			if (c >= 0 && c < Level.LENGTH && !Level.solid[c]) {
				Freezing.affect( c, fire );
			}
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
		return 15 * quantity;
	}
	
	@Override
	public String info() {
		return
			"A glass ball full of bitterly cold gas. It shatters where it lands and freezes everything beside it, you included if you stand too close.";
	}
}
