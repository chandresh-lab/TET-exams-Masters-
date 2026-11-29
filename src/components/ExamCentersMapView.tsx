import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  Pin,
  InfoWindow,
  useMapsLibrary,
  useAdvancedMarkerRef,
  useMap,
} from '@vis.gl/react-google-maps';
import { MapPin, Search, Navigation, Loader2, Building2, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { DropdownOption, SelectDropdown } from './DropdownMenu';
import heroExamCampusImg from '../assets/images/hero_exam_center_campus_1795628440786.jpg';

interface ExamHub {
  id: string;
  nameHi: string;
  nameEn: string;
  city: string;
  code: string;
  address: string;
  position: { lat: number; lng: number };
}

const TET_EXAM_HUBS: ExamHub[] = [
  {
    id: 'lucknow',
    nameHi: 'लखनऊ मंडल परीक्षा केंद्र क्षेत्र',
    nameEn: 'Lucknow Examination Hub',
    city: 'Lucknow, Uttar Pradesh',
    code: 'UPTET-LKO',
    address: 'Nishatganj & Gomti Nagar Education Zone, Lucknow',
    position: { lat: 26.8606, lng: 80.9462 },
  },
  {
    id: 'prayagraj',
    nameHi: 'प्रयागराज (PNP मुख्यालय क्षेत्र)',
    nameEn: 'Prayagraj (PNP Board HQ Zone)',
    city: 'Prayagraj, Uttar Pradesh',
    code: 'UPTET-PRY',
    address: 'Allen Ganj / Civil Lines Board Zone, Prayagraj',
    position: { lat: 25.4484, lng: 81.8333 },
  },
  {
    id: 'varanasi',
    nameHi: 'वाराणसी परीक्षा केंद्र क्षेत्र',
    nameEn: 'Varanasi Examination Hub',
    city: 'Varanasi, Uttar Pradesh',
    code: 'UPTET-VNS',
    address: 'Sigra & BHU Education Corridor, Varanasi',
    position: { lat: 25.3176, lng: 82.9739 },
  },
  {
    id: 'jaunpur',
    nameHi: 'जौनपुर परीक्षा केंद्र क्षेत्र',
    nameEn: 'Jaunpur Examination Hub',
    city: 'Jaunpur, Uttar Pradesh',
    code: 'UPTET-JNP',
    address: 'Civil Lines & Purvanchal University Zone, Jaunpur',
    position: { lat: 25.7464, lng: 82.6837 },
  },
  {
    id: 'agra',
    nameHi: 'आगरा परीक्षा केंद्र क्षेत्र',
    nameEn: 'Agra Examination Hub',
    city: 'Agra, Uttar Pradesh',
    code: 'UPTET-AGR',
    address: 'Sanjay Place & Khandari Campus Zone, Agra',
    position: { lat: 27.1986, lng: 78.0081 },
  },
  {
    id: 'gorakhpur',
    nameHi: 'गोरखपुर परीक्षा केंद्र क्षेत्र',
    nameEn: 'Gorakhpur Examination Hub',
    city: 'Gorakhpur, Uttar Pradesh',
    code: 'UPTET-GKP',
    address: 'Civil Lines & DDU University Zone, Gorakhpur',
    position: { lat: 26.7606, lng: 83.3732 },
  },
  {
    id: 'delhi',
    nameHi: 'दिल्ली (CBSE CTET मुख्य क्षेत्र)',
    nameEn: 'New Delhi (CBSE CTET Zone)',
    city: 'New Delhi',
    code: 'CTET-DEL',
    address: 'Preet Vihar & Patparganj CBSE Institutional Area, Delhi',
    position: { lat: 28.6366, lng: 77.2945 },
  },
];

interface SelectedSearchPlace {
  name: string;
  address: string;
  location: google.maps.LatLngLiteral;
  viewport?: google.maps.LatLngBounds | null;
}

function MapCameraSync({
  center,
  zoom,
  viewport,
}: {
  center: google.maps.LatLngLiteral;
  zoom: number;
  viewport?: google.maps.LatLngBounds | null;
}) {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    if (viewport) {
      map.fitBounds(viewport);
    } else {
      map.panTo(center);
      map.setZoom(zoom);
    }
  }, [map, center, zoom, viewport]);

  return null;
}

function HubMarker({
  hub,
  isSelected,
  language,
  onSelect,
}: {
  hub: ExamHub;
  isSelected: boolean;
  language: 'hi' | 'en';
  onSelect: () => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={hub.position}
        onClick={onSelect}
        title={language === 'hi' ? hub.nameHi : hub.nameEn}
      >
        <Pin
          background={isSelected ? '#FFD400' : '#0EA5E9'}
          borderColor="#0A1628"
          glyphColor="#0A1628"
          scale={isSelected ? 1.25 : 1.0}
        />
      </AdvancedMarker>
      {isSelected && marker && (
        <InfoWindow anchor={marker} maxWidth={260} onCloseClick={onSelect}>
          <div className="text-slate-900 p-1 space-y-1">
            <p className="font-black text-xs text-slate-950">
              {language === 'hi' ? hub.nameHi : hub.nameEn}
            </p>
            <p className="text-[11px] font-semibold text-amber-700">{hub.code}</p>
            <p className="text-[11px] text-slate-700">{hub.address}</p>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function SearchedPlaceMarker({
  place,
  onClose,
}: {
  place: SelectedSearchPlace;
  onClose: () => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [open, setOpen] = useState(true);

  useEffect(() => {
    setOpen(true);
  }, [place]);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={place.location}
        onClick={() => setOpen(true)}
        title={place.name}
      >
        <Pin background="#10B981" borderColor="#064E3B" glyphColor="#FFFFFF" scale={1.25} />
      </AdvancedMarker>
      {open && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={270}
          onCloseClick={() => {
            setOpen(false);
            onClose();
          }}
        >
          <div className="text-slate-900 p-1 space-y-1">
            <p className="font-black text-xs text-slate-950">{place.name}</p>
            <p className="text-[11px] text-slate-700">{place.address}</p>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function PlacesAutocompleteBox({
  language,
  onPlaceResolved,
}: {
  language: 'hi' | 'en';
  onPlaceResolved: (place: SelectedSearchPlace) => void;
}) {
  const placesLib = useMapsLibrary('places');
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const [inputValue, setInputValue] = useState('');
  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (!placesLib || !inputValue.trim()) {
      setSuggestions([]);
      return;
    }

    const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib;
    if (!sessionTokenRef.current) {
      sessionTokenRef.current = new AutocompleteSessionToken();
    }

    let cancelled = false;
    setSearching(true);

    const timer = setTimeout(() => {
      AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: inputValue.trim(),
        sessionToken: sessionTokenRef.current!,
        includedRegionCodes: ['in'],
      })
        .then((res) => {
          if (!cancelled) {
            setSuggestions(res.suggestions || []);
            setSearching(false);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setSuggestions([]);
            setSearching(false);
          }
        });
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [placesLib, inputValue]);

  const handleSelectSuggestion = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!placesLib || !suggestion.placePrediction) return;

      const place = suggestion.placePrediction.toPlace();
      await place.fetchFields({
        fields: ['displayName', 'formattedAddress', 'location', 'viewport'],
      });

      if (place.location) {
        onPlaceResolved({
          name: place.displayName || suggestion.placePrediction.text.text,
          address: place.formattedAddress || '',
          location: {
            lat: place.location.lat(),
            lng: place.location.lng(),
          },
          viewport: place.viewport || null,
        });
      }

      setInputValue('');
      setSuggestions([]);
      sessionTokenRef.current = null;
    },
    [placesLib, onPlaceResolved]
  );

  return (
    <div className="relative">
      <div className="relative">
        <Search className="w-4 h-4 text-tm-text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          placeholder={
            language === 'hi'
              ? 'शहर, परीक्षा केंद्र, DIET या लाइब्रेरी खोजें...'
              : 'Search Indian city, exam center, DIET campus, or library...'
          }
          className="w-full bg-tm-bg border border-tm-border text-tm-text pl-10 pr-9 py-3 rounded-xl text-sm focus:border-tm-accent focus:outline-none"
        />
        {searching && (
          <Loader2 className="w-4 h-4 text-tm-accent animate-spin absolute right-3 top-1/2 -translate-y-1/2" />
        )}
        {!searching && inputValue && (
          <button
            type="button"
            onClick={() => {
              setInputValue('');
              setSuggestions([]);
            }}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-tm-text-muted hover:text-tm-text"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {suggestions.length > 0 && (
        <ul className="absolute z-30 left-0 right-0 mt-1.5 bg-tm-bg border border-tm-accent/50 rounded-xl shadow-2xl max-h-60 overflow-y-auto divide-y divide-tm-border">
          {suggestions.map((item, idx) => (
            <li
              key={idx}
              onClick={() => void handleSelectSuggestion(item)}
              className="px-3.5 py-2.5 text-xs text-tm-text-soft hover:bg-tm-surface-alt cursor-pointer flex items-center gap-2"
            >
              <MapPin className="w-3.5 h-3.5 text-tm-accent shrink-0" />
              <span className="truncate">{item.placePrediction?.text.text}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export const ExamCentersMapView: React.FC = () => {
  const { language } = useLanguage();
  const [mapsApiKey, setMapsApiKey] = useState<string>(
    import.meta.env.VITE_GOOGLE_MAPS_API_KEY || ''
  );
  const [loadingKey, setLoadingKey] = useState<boolean>(!import.meta.env.VITE_GOOGLE_MAPS_API_KEY);
  const [selectedHubId, setSelectedHubId] = useState<string | null>('lucknow');
  const [searchedPlace, setSearchedPlace] = useState<SelectedSearchPlace | null>(null);
  const [mapCenter, setMapCenter] = useState<google.maps.LatLngLiteral>({
    lat: 26.8606,
    lng: 80.9462,
  });
  const [mapZoom, setMapZoom] = useState<number>(7);
  const [mapViewport, setMapViewport] = useState<google.maps.LatLngBounds | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  useEffect(() => {
    if (mapsApiKey) {
      setLoadingKey(false);
      return;
    }
    fetch('/api/config/maps')
      .then((res) => {
        const ct = res.headers.get('content-type') || '';
        return res.ok && ct.includes('application/json') ? res.json() : {};
      })
      .then((data: { apiKey?: string }) => {
        if (data?.apiKey) setMapsApiKey(data.apiKey);
      })
      .catch(() => {})
      .finally(() => setLoadingKey(false));
  }, [mapsApiKey]);

  const handleSelectHub = (hub: ExamHub) => {
    setSelectedHubId(hub.id);
    setSearchedPlace(null);
    setMapViewport(null);
    setMapCenter(hub.position);
    setMapZoom(11);
  };

  const handlePlaceResolved = (place: SelectedSearchPlace) => {
    setSelectedHubId(null);
    setSearchedPlace(place);
    setMapViewport(place.viewport || null);
    setMapCenter(place.location);
    setMapZoom(14);
  };

  return (
    <div className="space-y-6 pb-16">
      <div className="bg-gradient-to-r from-tm-surface via-tm-surface-alt to-tm-surface border-2 border-tm-accent/50 rounded-3xl p-6 sm:p-8 shadow-2xl">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest text-tm-accent">
              <Navigation className="w-3.5 h-3.5" />
              <span>{language === 'hi' ? 'परीक्षा केंद्र व अध्ययन लोकेटर' : 'EXAM CENTER & STUDY LOCATOR'}</span>
            </span>
            <h1 className="text-2xl sm:text-3xl font-black text-tm-text">
              {language === 'hi'
                ? 'UPTET & CTET परीक्षा केंद्र मानचित्र'
                : 'UPTET & CTET Exam Centers Map'}
            </h1>
            <p className="text-xs sm:text-sm text-tm-text-soft leading-relaxed">
              {language === 'hi'
                ? 'अपने जिले के प्रमुख परीक्षा केंद्र, DIET परिसर या नजदीकी अध्ययन केंद्र मानचित्र पर खोजें।'
                : 'Explore major UP & Central TET examination cities or search any exam center, DIET campus, or library.'}
            </p>
          </div>

          <div className="lg:col-span-5">
            <div className="relative aspect-[16/9] rounded-2xl overflow-hidden border border-tm-border bg-slate-900 shadow-md group">
              {!heroImgFailed ? (
                <img
                  src={heroExamCampusImg}
                  alt={
                    language === 'hi'
                      ? 'परीक्षा केंद्र और DIET परिसर लोकेटर'
                      : 'Indian Examination Center Campus'
                  }
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-500"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-blue-950 via-slate-900 to-slate-950" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-3.5 text-white">
                <p className="text-[11px] font-bold text-amber-300 uppercase tracking-wider">
                  {language === 'hi' ? 'Google मानचित्र एवं स्थान खोज' : 'Google Maps Center Finder'}
                </p>
                <p className="text-xs font-semibold text-blue-100">
                  {language === 'hi'
                    ? 'लखनऊ, प्रयागराज, वाराणसी, आगरा, गोरखपुर व जौनपुर केंद्र'
                    : 'Lucknow, Prayagraj, Varanasi, Agra, Gorakhpur & Jaunpur Hubs'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {loadingKey ? (
        <div className="bg-tm-surface border border-tm-border rounded-3xl p-12 text-center space-y-3">
          <Loader2 className="w-8 h-8 text-tm-accent animate-spin mx-auto" />
          <p className="text-sm text-tm-text-soft">
            {language === 'hi' ? 'मानचित्र लोड हो रहा है...' : 'Loading interactive map...'}
          </p>
        </div>
      ) : !mapsApiKey ? (
        (() => {
          const activeHub = TET_EXAM_HUBS.find((h) => h.id === selectedHubId) || TET_EXAM_HUBS[0];
          const delta = 0.08;
          const bbox = `${activeHub.position.lng - delta},${activeHub.position.lat - delta},${activeHub.position.lng + delta},${activeHub.position.lat + delta}`;
          const osmEmbedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(
            bbox
          )}&layer=mapnik&marker=${activeHub.position.lat},${activeHub.position.lng}`;
          const googleDirectionsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
            `${activeHub.nameEn}, ${activeHub.city}`
          )}`;
          return (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="bg-tm-surface border border-tm-border rounded-3xl p-5 space-y-4">
                <SelectDropdown
                  label={language === 'hi' ? 'प्रमुख परीक्षा मंडल केंद्र चुनें' : 'Select Major TET Exam Hub'}
                  labelIcon={<Building2 className="w-3.5 h-3.5 text-tm-accent" />}
                  value={activeHub.id}
                  searchable
                  searchPlaceholder={language === 'hi' ? 'शहर या कोड खोजें...' : 'Search hub city or code...'}
                  placeholder={language === 'hi' ? 'परीक्षा केंद्र शहर चुनें...' : 'Choose an examination hub...'}
                  options={TET_EXAM_HUBS.map(
                    (hub): DropdownOption<string> => ({
                      value: hub.id,
                      label: language === 'hi' ? hub.nameHi : hub.nameEn,
                      sublabel: hub.address,
                      badge: hub.code,
                    })
                  )}
                  onChange={(hubId) => {
                    const matched = TET_EXAM_HUBS.find((h) => h.id === hubId);
                    if (matched) handleSelectHub(matched);
                  }}
                />

                <div className="bg-tm-bg border border-tm-border rounded-2xl p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-black uppercase tracking-wider text-tm-accent">
                      {activeHub.city}
                    </span>
                    <span className="text-[10px] font-bold text-tm-accent bg-tm-surface px-2 py-0.5 rounded border border-tm-border">
                      {activeHub.code}
                    </span>
                  </div>
                  <p className="text-xs font-black text-tm-text">
                    {language === 'hi' ? activeHub.nameHi : activeHub.nameEn}
                  </p>
                  <p className="text-[11px] text-tm-text-muted leading-relaxed">
                    {activeHub.address}
                  </p>
                  <a
                    href={googleDirectionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-tm-accent text-tm-accent-fg text-xs font-extrabold hover:bg-tm-accent-hover transition-colors"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    <span>{language === 'hi' ? 'Google Maps में खोलें' : 'Open in Google Maps'}</span>
                  </a>
                </div>
              </div>

              <div className="lg:col-span-2 bg-tm-surface border-2 border-tm-border rounded-3xl overflow-hidden shadow-2xl h-[440px] sm:h-[520px] w-full">
                <iframe
                  title={language === 'hi' ? activeHub.nameHi : activeHub.nameEn}
                  src={osmEmbedUrl}
                  className="w-full h-full border-0"
                  loading="lazy"
                />
              </div>
            </div>
          );
        })()
      ) : (
        <APIProvider
          apiKey={mapsApiKey}
          libraries={['places', 'marker']}
          language={language === 'hi' ? 'hi' : 'en'}
          region="IN"
        >
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Sidebar: Place Search + Hub List */}
            <div className="bg-tm-surface border border-tm-border rounded-3xl p-5 space-y-4">
              <PlacesAutocompleteBox
                language={language}
                onPlaceResolved={handlePlaceResolved}
              />

              {searchedPlace && (
                <div className="bg-emerald-500/12 border border-emerald-500/40 rounded-2xl p-3.5 space-y-1">
                  <p className="text-[10px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    {language === 'hi' ? 'चयनित स्थान' : 'Selected Location'}
                  </p>
                  <p className="text-sm font-black text-tm-text">{searchedPlace.name}</p>
                  {searchedPlace.address && (
                    <p className="text-xs text-tm-text-soft">{searchedPlace.address}</p>
                  )}
                </div>
              )}

              <div className="space-y-3">
                <SelectDropdown
                  label={language === 'hi' ? 'प्रमुख परीक्षा मंडल केंद्र चुनें' : 'Select Major TET Exam Hub'}
                  labelIcon={<Building2 className="w-3.5 h-3.5 text-tm-accent" />}
                  value={selectedHubId || ''}
                  searchable
                  searchPlaceholder={language === 'hi' ? 'शहर या कोड खोजें...' : 'Search hub city or code...'}
                  placeholder={language === 'hi' ? 'परीक्षा केंद्र शहर चुनें...' : 'Choose an examination hub...'}
                  options={TET_EXAM_HUBS.map(
                    (hub): DropdownOption<string> => ({
                      value: hub.id,
                      label: language === 'hi' ? hub.nameHi : hub.nameEn,
                      sublabel: hub.address,
                      badge: hub.code,
                    })
                  )}
                  onChange={(hubId) => {
                    const matched = TET_EXAM_HUBS.find((h) => h.id === hubId);
                    if (matched) handleSelectHub(matched);
                  }}
                />

                {selectedHubId && (() => {
                  const activeHub = TET_EXAM_HUBS.find((h) => h.id === selectedHubId);
                  if (!activeHub) return null;
                  return (
                    <div className="bg-tm-bg border border-tm-border rounded-2xl p-4 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-black uppercase tracking-wider text-tm-accent">
                          {activeHub.city}
                        </span>
                        <span className="text-[10px] font-bold text-tm-accent bg-tm-surface px-2 py-0.5 rounded border border-tm-border">
                          {activeHub.code}
                        </span>
                      </div>
                      <p className="text-xs font-black text-tm-text">
                        {language === 'hi' ? activeHub.nameHi : activeHub.nameEn}
                      </p>
                      <p className="text-[11px] text-tm-text-muted leading-relaxed">
                        {activeHub.address}
                      </p>
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* Map Viewport */}
            <div className="lg:col-span-2 bg-tm-surface border-2 border-tm-border rounded-3xl overflow-hidden shadow-2xl h-[440px] sm:h-[520px] w-full">
              <GoogleMap
                mapId="DEMO_MAP_ID"
                defaultCenter={{ lat: 26.8606, lng: 80.9462 }}
                defaultZoom={7}
                gestureHandling="greedy"
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                className="w-full h-full"
              >
                <MapCameraSync center={mapCenter} zoom={mapZoom} viewport={mapViewport} />

                {TET_EXAM_HUBS.map((hub) => (
                  <HubMarker
                    key={hub.id}
                    hub={hub}
                    isSelected={selectedHubId === hub.id}
                    language={language}
                    onSelect={() => handleSelectHub(hub)}
                  />
                ))}

                {searchedPlace && (
                  <SearchedPlaceMarker
                    place={searchedPlace}
                    onClose={() => setSearchedPlace(null)}
                  />
                )}
              </GoogleMap>
            </div>
          </div>
        </APIProvider>
      )}
    </div>
  );
};
