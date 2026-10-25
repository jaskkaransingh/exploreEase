export const darkCinematicMapStyle = [
  { elementType: "geometry", stylers: [{ color: "#090C0E" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#090C0E" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#748a96" }] }, // Muted blue-grey text
  {
    featureType: "administrative.locality",
    elementType: "labels.text.fill",
    stylers: [{ color: "#d4d4d4" }], // Lighter text for cities
  },
  {
    featureType: "poi",
    elementType: "labels",
    stylers: [{ visibility: "off" }], // Hide points of interest for cleaner look
  },
  {
    featureType: "poi.park",
    elementType: "geometry",
    stylers: [{ color: "#0f1618" }], // Slightly lighter dark for parks
  },
  {
    featureType: "road",
    elementType: "geometry",
    stylers: [{ color: "#162024" }], // Subtle roads
  },
  {
    featureType: "road",
    elementType: "geometry.stroke",
    stylers: [{ color: "#1c282d" }],
  },
  {
    featureType: "road",
    elementType: "labels",
    stylers: [{ visibility: "off" }], // Hide road labels
  },
  {
    featureType: "transit",
    elementType: "geometry",
    stylers: [{ color: "#1b272c" }],
  },
  {
    featureType: "water",
    elementType: "geometry",
    stylers: [{ color: "#040608" }], // Very dark water
  },
  {
    featureType: "water",
    elementType: "labels.text.fill",
    stylers: [{ color: "#455963" }],
  },
];
